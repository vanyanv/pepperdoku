import Capacitor
import Foundation
import GameKit
import UIKit

/// Game Center. In JavaScript: Capacitor.Plugins.GameCenter, used by game/center.js, which also holds the ids.
///   signIn({ ask, known }) -> { signedIn, declined, player }
///     ask    the player tapped for it, so iOS may show its sign-in screen. Without it nothing is ever shown.
///     known  the player has used Game Center here before
///     declined  true when the player is signed out or said no, false when something else went wrong
///   submit({ board, score })
///   unlock({ ids })
///   open()
/// The event "changed", with the same three values, comes when somebody signs in or out later.
@objc(GameCenterPlugin)
public class GameCenterPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GameCenterPlugin"
    public let jsName = "GameCenter"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "signIn", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "submit", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unlock", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise)
    ]

    private var waiting: CAPPluginCall?
    private var asking = false
    /// iOS 16 to 18 hand over their sign-in screen. It is kept until the player asks for it.
    private var screen: UIViewController?

    private func state(declined: Bool = false) -> [String: Any] {
        let me = GKLocalPlayer.local
        return ["signedIn": me.isAuthenticated, "declined": declined && !me.isAuthenticated, "player": me.isAuthenticated ? me.gamePlayerID : ""]
    }

    private func answer(declined: Bool) {
        let now = state(declined: declined)
        asking = false
        if let call = waiting {
            waiting = nil
            call.resolve(now)
        } else {
            notifyListeners("changed", data: now)
        }
    }

    @objc func signIn(_ call: CAPPluginCall) {
        let ask = call.getBool("ask") ?? false
        let known = call.getBool("known") ?? false
        DispatchQueue.main.async {
            if GKLocalPlayer.local.isAuthenticated {
                call.resolve(self.state())
                return
            }
            // From iOS 26 on the system shows its own sign-in screen to somebody who is signed out, and an app can't hold it back.
            if #available(iOS 26.0, *), !ask, !known {
                call.resolve(self.state())
                return
            }
            // The player is being asked already, and the quiet check at the start must not take that away.
            if !ask, self.asking, self.waiting != nil {
                call.resolve(self.state())
                return
            }
            // An earlier question that iOS never answered.
            self.waiting?.resolve(self.state())
            self.waiting = call
            self.asking = ask
            if ask, let screen = self.screen {
                self.screen = nil
                self.bridge?.viewController?.present(screen, animated: true)
                return
            }
            GKLocalPlayer.local.authenticateHandler = { [weak self] screen, error in
                DispatchQueue.main.async { self?.heard(screen, error) }
            }
        }
    }

    private func heard(_ screen: UIViewController?, _ error: Error?) {
        if let screen = screen {
            if asking {
                bridge?.viewController?.present(screen, animated: true)
            } else {
                self.screen = screen
                answer(declined: true)
            }
            return
        }
        self.screen = nil
        var declined = false
        if let problem = error as NSError?, problem.domain == GKErrorDomain {
            let no: [GKError.Code] = [.cancelled, .userDenied, .notAuthenticated]
            declined = no.contains { $0.rawValue == problem.code }
        }
        answer(declined: declined)
    }

    /// Rejects the call when nobody is signed in.
    private func signedIn(_ call: CAPPluginCall) -> Bool {
        if GKLocalPlayer.local.isAuthenticated { return true }
        call.reject("Not signed in to Game Center")
        return false
    }

    @objc func submit(_ call: CAPPluginCall) {
        guard let board = call.getString("board"), let score = call.getInt("score") else {
            call.reject("Must provide a board and a score")
            return
        }
        guard signedIn(call) else { return }
        GKLeaderboard.submitScore(score, context: 0, player: GKLocalPlayer.local, leaderboardIDs: [board]) { error in
            if let error = error { call.reject(error.localizedDescription) } else { call.resolve() }
        }
    }

    @objc func unlock(_ call: CAPPluginCall) {
        guard let ids = call.getArray("ids") as? [String], !ids.isEmpty else {
            call.reject("Must provide ids")
            return
        }
        guard signedIn(call) else { return }
        let done = ids.map { id -> GKAchievement in
            let one = GKAchievement(identifier: id)
            one.percentComplete = 100
            // Everything earned before signing in arrives at once. That is no moment for a row of banners.
            one.showsCompletionBanner = ids.count < 3
            return one
        }
        GKAchievement.report(done) { error in
            if let error = error { call.reject(error.localizedDescription) } else { call.resolve() }
        }
    }

    @objc func open(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.signedIn(call) else { return }
            // Answers at once: on some versions of iOS the handler never runs.
            GKAccessPoint.shared.trigger(state: .dashboard) {}
            call.resolve()
        }
    }
}

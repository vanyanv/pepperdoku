import Capacitor
import DeclaredAgeRange
import UIKit

/// Whether the player is under 13, as far as iOS knows and tells (Apple's Declared Age Range). In JavaScript: Capacitor.Plugins.Age
///   range({ launch }) -> { known: true, under: true or false }, or { known: false } when iOS can't say or the player would rather not
///   launch: ask only where the law wants apps to (iOS decides that), so nobody else gets Apple's sheet at the start
/// Only this one fact leaves the plugin. Needs iOS 26 and an entitlement that free Apple accounts can't have, so test builds always answer { known: false }.
@objc(AgePlugin)
public class AgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AgePlugin"
    public let jsName = "Age"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "range", returnType: CAPPluginReturnPromise)
    ]

    @objc func range(_ call: CAPPluginCall) {
        let launch = call.getBool("launch") ?? false
        Task { @MainActor in
            var under: Bool?
            if #available(iOS 26.0, *), let screen = self.bridge?.viewController {
                under = await self.isUnder13(on: screen, launch: launch)
            }
            if let under = under {
                call.resolve(["known": true, "under": under])
            } else {
                call.resolve(["known": false])
            }
        }
    }

    @available(iOS 26.0, *)
    @MainActor
    private func isUnder13(on screen: UIViewController, launch: Bool) async -> Bool? {
        do {
            if launch {
                guard #available(iOS 26.2, *) else { return nil }
                guard try await AgeRangeService.shared.isEligibleForAgeFeatures else { return nil }
            }
            let answer = try await AgeRangeService.shared.requestAgeRange(ageGates: 13, in: screen)
            guard case let .sharing(range) = answer else { return nil }
            // Local rules may bring other gates than ours, so a range that reaches across 13 says nothing.
            if let from = range.lowerBound, from >= 13 { return false }
            if let to = range.upperBound, to <= 13 { return true }
            return nil
        } catch {
            return nil
        }
    }
}

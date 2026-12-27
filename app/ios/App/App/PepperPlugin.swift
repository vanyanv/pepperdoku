import Capacitor
import Foundation
import Security
import StoreKit
import UIKit

/// What the game needs from iOS and no ready-made plugin offers. In JavaScript: Capacitor.Plugins.Pepper
///   keychainGet({ key }) -> { value }   value is null when there is nothing under that key
///   keychainSet({ key, value })
///   keychainRemove({ key })
///   askReview()                         iOS decides whether the question really shows
@objc(PepperPlugin)
public class PepperPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PepperPlugin"
    public let jsName = "Pepper"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "keychainGet", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "keychainSet", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "keychainRemove", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "askReview", returnType: CAPPluginReturnPromise)
    ]

    /// One keychain entry of this app. Never synced to iCloud.
    private func entry(_ key: String) -> [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: Bundle.main.bundleIdentifier ?? "PepperDoku",
            kSecAttrAccount as String: key,
            kSecAttrSynchronizable as String: false
        ]
    }

    private func name(of call: CAPPluginCall) -> String? {
        guard let key = call.getString("key"), !key.isEmpty else {
            call.reject("Must provide a key")
            return nil
        }
        return key
    }

    @objc func keychainGet(_ call: CAPPluginCall) {
        guard let key = name(of: call) else { return }
        var query = entry(key), found: CFTypeRef?
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        switch SecItemCopyMatching(query as CFDictionary, &found) {
        case errSecSuccess:
            guard let data = found as? Data, let value = String(data: data, encoding: .utf8) else {
                call.reject("Unreadable keychain entry")
                return
            }
            call.resolve(["value": value])
        case errSecItemNotFound:
            call.resolve(["value": NSNull()])
        case let status:
            call.reject("Keychain error \(status)")
        }
    }

    @objc func keychainSet(_ call: CAPPluginCall) {
        guard let key = name(of: call) else { return }
        guard let value = call.getString("value") else {
            call.reject("Must provide a value")
            return
        }
        // Readable once the phone has been unlocked after a restart, and never moved to another device.
        let content: [String: Any] = [
            kSecValueData as String: Data(value.utf8),
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        ]
        var status = SecItemUpdate(entry(key) as CFDictionary, content as CFDictionary)
        if status == errSecItemNotFound {
            status = SecItemAdd(entry(key).merging(content) { $1 } as CFDictionary, nil)
        }
        if status == errSecSuccess { call.resolve() } else { call.reject("Keychain error \(status)") }
    }

    @objc func keychainRemove(_ call: CAPPluginCall) {
        guard let key = name(of: call) else { return }
        let status = SecItemDelete(entry(key) as CFDictionary)
        if status == errSecSuccess || status == errSecItemNotFound { call.resolve() } else { call.reject("Keychain error \(status)") }
    }

    @objc func askReview(_ call: CAPPluginCall) {
        Task { @MainActor in
            if let scene = self.bridge?.viewController?.view.window?.windowScene {
                AppStore.requestReview(in: scene)
            }
            call.resolve()
        }
    }
}

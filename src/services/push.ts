// Helper function to convert VAPID public key
function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/\-/g, "+").replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Dispatches a browser notification
 */
export async function sendNativeNotification(title: string, body: string, extra?: any): Promise<void> {
  if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
    try {
      new Notification(title, {
        body,
        icon: "/njplay.png",
        badge: "/njplay.png",
        data: extra,
      });
    } catch (err) {
      console.warn("Failed web notification:", err);
    }
  }
}

export async function requestPushPermissionAndSubscribe(userId: string): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }

  let permission: NotificationPermission;
  try {
    permission = await Notification.requestPermission();
  } catch (e) {
    permission = await new Promise<NotificationPermission>((resolve) => {
      Notification.requestPermission(resolve);
    });
  }

  if (permission !== "granted") {
    throw new Error("Notification permission was not granted. Please enable notifications in your browser settings.");
  }

  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return true; // Simple browser notifications supported even if PushManager is not
  }

  try {
    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    const vapidRes = await fetch("/api/vapid-public-key");
    if (!vapidRes.ok) {
      return true;
    }
    const { publicKey } = await vapidRes.json();
    if (!publicKey) {
      return true;
    }

    const applicationServerKey = urlBase64ToUint8Array(publicKey);
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });

    const subJson = subscription.toJSON();
    if (subJson.endpoint) {
      await fetch("/api/push-subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          subscription: {
            endpoint: subJson.endpoint,
            keys: subJson.keys || {},
          },
        }),
      });
    }
  } catch (err) {
    console.warn("PushManager registration optional notice:", err);
  }

  return true;
}

export async function isPushSubscribed(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }
  return Notification.permission === "granted";
}


import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { AISubscription, Language } from '../types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function rescheduleRenewalNotifications(
  subs: AISubscription[],
  leadDays: number[],
  enabled: boolean,
  lang: Language
): Promise<number> {
  if (Platform.OS === 'web') return 0;

  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!enabled) return 0;

  const granted = await requestNotificationPermission();
  if (!granted) return 0;

  const now = Date.now();
  let scheduled = 0;

  for (const sub of subs) {
    if (!sub.alertsEnabled || sub.status !== 'active' || sub.billingCycle === 'payg') {
      continue;
    }
    const renewalMs = new Date(sub.nextRenewalAt).getTime();
    if (Number.isNaN(renewalMs)) continue;

    for (const days of leadDays) {
      const triggerMs = renewalMs - days * 24 * 60 * 60 * 1000;
      if (triggerMs <= now + 60_000) continue;

      const title =
        lang === 'ar'
          ? `تذكير تجديد ${sub.name}`
          : `${sub.name} renewal reminder`;
      const body =
        lang === 'ar'
          ? `باقة ${sub.planName} ستتجدد خلال ${days === 1 ? 'يوم واحد' : `${days} أيام`} (${sub.price} ${sub.currency})`
          : `Your ${sub.planName} plan renews in ${days} day${days > 1 ? 's' : ''} (${sub.price} ${sub.currency})`;

      await Notifications.scheduleNotificationAsync({
        content: { title, body, data: { subId: sub.id } },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(triggerMs),
        },
      });
      scheduled++;
    }
  }

  return scheduled;
}

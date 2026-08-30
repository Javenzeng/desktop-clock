export function getNotificationStrings(locale) {
  if (locale === 'en-US') {
    return {
      alarmTitle: 'Alarm',
      countdownTitle: 'Timer',
      countdownBody: 'Time is up!'
    };
  }
  
  // Default to zh-CN
  return {
    alarmTitle: '闹钟',
    countdownTitle: '倒计时',
    countdownBody: '时间到！'
  };
}

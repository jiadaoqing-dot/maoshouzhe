package app.maoshouzhe;

import android.app.*;
import android.content.*;
import java.time.*;
import java.util.*;
import org.json.*;

/** Once a day: shows the reminders that are due. The web app computes them; this keeps and delivers them. */
public class Reminders extends BroadcastReceiver {
    static final String TICK = "app.maoshouzhe.TICK", CHANNEL = "due";

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("reminders", Context.MODE_PRIVATE); }
    static boolean on(Context c) { return prefs(c).getBoolean("on", false); }
    static int hour(Context c) { return prefs(c).getInt("hour", 9); }
    static NotificationManager manager(Context c) { return c.getSystemService(NotificationManager.class); }

    @Override public void onReceive(Context c, Intent i) {
        if (TICK.equals(i.getAction())) deliver(c);
        schedule(c);
    }

    static void schedule(Context c) {
        PendingIntent p = PendingIntent.getBroadcast(c, 1, new Intent(c, Reminders.class).setAction(TICK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        AlarmManager a = c.getSystemService(AlarmManager.class);
        if (!on(c)) { a.cancel(p); return; }
        a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next(ZonedDateTime.now(), hour(c)).toInstant().toEpochMilli(), p);
    }
    static ZonedDateTime next(ZonedDateTime now, int hour) {
        ZonedDateTime t = now.toLocalDate().atTime(hour, 0).atZone(now.getZone());
        return t.isAfter(now) ? t : now.toLocalDate().plusDays(1).atTime(hour, 0).atZone(now.getZone());
    }

    /** Every reminder is shown once: "sent" keeps the keys that were. */
    static void deliver(Context c) {
        List<String> due = new ArrayList<>();
        Set<String> sent = new HashSet<>(prefs(c).getStringSet("sent", Collections.emptySet())), known = new HashSet<>(), items = new HashSet<>();
        boolean backup = false;   // the one reminder that is about no item
        String item = "", today = LocalDate.now().toString();
        try {
            JSONArray all = new JSONArray(prefs(c).getString("list", "[]"));
            for (int k = 0; k < all.length(); k++) {
                JSONObject e = all.getJSONObject(k);
                String key = e.getString("key");
                known.add(key);
                if (e.getString("date").compareTo(today) > 0 || !sent.add(key)) continue;
                due.add(e.getString("text"));
                if (e.getString("item").isEmpty()) backup = true; else items.add(item = e.getString("item"));
            }
        } catch (JSONException e) { return; }
        sent.retainAll(known);
        if (due.isEmpty() || show(c, due.size() == 1 ? due.get(0) : "有" + due.size() + "件事要留意", String.join("\n", due), items.isEmpty() ? "home" : items.size() == 1 && !backup ? "item-" + item : "remind"))
            prefs(c).edit().putStringSet("sent", sent).apply();
    }

    static boolean show(Context c, String title, String text, String page) {
        NotificationManager m = manager(c);
        if (!m.areNotificationsEnabled()) return false;
        m.createNotificationChannel(new NotificationChannel(CHANNEL, "快用完、快过期和备份", NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = new Intent(c, MainActivity.class).setAction("app.maoshouzhe.OPEN").putExtra("page", page).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        Notification.Builder b = new Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_note).setColor(0xFF1B1917).setContentTitle(title).setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(c, 2, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        if (!text.equals(title)) b.setContentText(text.replace('\n', '，')).setStyle(new Notification.BigTextStyle().bigText(text));
        m.notify(1, b.build());
        return true;
    }
}

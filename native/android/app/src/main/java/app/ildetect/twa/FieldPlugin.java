package app.ildetect.twa;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import android.content.Intent;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;

/** Field recording: GPS track in a foreground service (keeps working with the screen off) and the phone's step counter. */
@CapacitorPlugin(
    name = "Field",
    permissions = {
        @Permission(alias = "location", strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }),
        @Permission(alias = "activity", strings = { Manifest.permission.ACTIVITY_RECOGNITION }),
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class FieldPlugin extends Plugin {

    private boolean hasStepSensor() {
        SensorManager sm = (SensorManager) getContext().getSystemService(android.content.Context.SENSOR_SERVICE);
        return sm != null && sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null;
    }

    private boolean granted(String alias) {
        if (alias.equals("activity") && Build.VERSION.SDK_INT < 29) return true;
        if (alias.equals("notifications") && Build.VERSION.SDK_INT < 33) return true;
        return getPermissionState(alias) == PermissionState.GRANTED;
    }

    @PluginMethod
    public void start(PluginCall call) {
        List<String> need = new ArrayList<>();
        for (String a : new String[] { "location", "activity", "notifications" }) if (!granted(a)) need.add(a);
        if (need.isEmpty()) { begin(call); return; }
        requestPermissionForAliases(need.toArray(new String[0]), call, "permsDone");
    }

    @PermissionCallback
    private void permsDone(PluginCall call) { begin(call); }

    private void begin(PluginCall call) {
        JSObject r = new JSObject();
        boolean loc = granted("location");
        boolean steps = hasStepSensor() && granted("activity");
        r.put("location", loc);
        r.put("steps", steps);
        if (loc) {
            Intent i = new Intent(getContext(), TrackService.class);
            i.putExtra("title", call.getString("title", "ILDetect"));
            i.putExtra("text", call.getString("text", ""));
            i.putExtra("steps", steps);
            i.putExtra("interval", (long) call.getInt("interval", 2000));
            i.putExtra("minDist", call.getFloat("minDist", 0f));
            ContextCompat.startForegroundService(getContext(), i);
        }
        call.resolve(r);
    }

    /* Alerts as phone notifications: they vibrate on the phone and are mirrored to a paired watch (Galaxy Watch, Wear OS). */
    static final String ALERTS = "alerts";

    @PluginMethod
    public void notifyPermission(PluginCall call) {
        if (granted("notifications")) { JSObject r = new JSObject(); r.put("granted", true); call.resolve(r); return; }
        requestPermissionForAlias("notifications", call, "notifyPermDone");
    }

    @PermissionCallback
    private void notifyPermDone(PluginCall call) { JSObject r = new JSObject(); r.put("granted", granted("notifications")); call.resolve(r); }

    @PluginMethod
    public void notify(PluginCall call) {
        JSObject r = new JSObject();
        if (!granted("notifications")) { r.put("shown", false); call.resolve(r); return; }
        android.content.Context ctx = getContext();
        NotificationManager nm = (NotificationManager) ctx.getSystemService(android.content.Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null && nm.getNotificationChannel(ALERTS) == null) {
            NotificationChannel ch = new NotificationChannel(ALERTS, "Field alerts", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Restricted zone, sunset, return time, arrival, group activity, low battery");
            ch.enableVibration(true);
            ch.setVibrationPattern(new long[] { 0, 400, 200, 400 });
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(ctx, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 1, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        String title = call.getString("title", "ILDetect"), body = call.getString("body", ""), tag = call.getString("tag", "alert");
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, ALERTS)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title).setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setVibrate(new long[] { 0, 400, 200, 400 })
            .setAutoCancel(true).setContentIntent(pi);
        try {
            NotificationManagerCompat.from(ctx).notify(tag, 2, b.build());
            r.put("shown", true);
        } catch (SecurityException e) { r.put("shown", false); }
        call.resolve(r);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), TrackService.class));
        call.resolve();
    }

    /** Returns the points recorded since the last call, and the steps since start (-1 when unknown). */
    @PluginMethod
    public void drain(PluginCall call) {
        JSArray pts = new JSArray();
        for (double[] p : TrackService.take()) {
            JSONArray a = new JSONArray();
            try { for (double v : p) a.put(v); } catch (Exception ignored) {}
            pts.put(a);
        }
        JSObject r = new JSObject();
        r.put("points", pts);
        r.put("steps", TrackService.steps());
        r.put("running", TrackService.isRunning());
        call.resolve(r);
    }
}

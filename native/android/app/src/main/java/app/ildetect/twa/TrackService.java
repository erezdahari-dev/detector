package app.ildetect.twa;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Looper;
import androidx.core.app.NotificationCompat;
import java.util.ArrayList;
import java.util.List;

/** Foreground service that records GPS points and steps while an outing is running. */
public class TrackService extends Service implements LocationListener, SensorEventListener {
    private static final String CHANNEL = "track";
    private static final List<double[]> BUF = new ArrayList<>();
    private static volatile boolean running = false;
    private static volatile int stepCount = -1;
    private float stepBase = -1;
    private LocationManager lm;
    private SensorManager sm;

    static synchronized List<double[]> take() { List<double[]> out = new ArrayList<>(BUF); BUF.clear(); return out; }
    private static synchronized void add(double[] p) { if (BUF.size() < 20000) BUF.add(p); }
    static int steps() { return stepCount; }
    static boolean isRunning() { return running; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (running) return START_STICKY;
        running = true;
        stepCount = -1; stepBase = -1;
        synchronized (TrackService.class) { BUF.clear(); }
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null) nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Track recording", NotificationManager.IMPORTANCE_LOW));
        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        String title = intent != null ? intent.getStringExtra("title") : null;
        String text = intent != null ? intent.getStringExtra("text") : null;
        Notification n = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setContentTitle(title != null ? title : "ILDetect")
            .setContentText(text != null ? text : "")
            .setOngoing(true).setContentIntent(pi).setOnlyAlertOnce(true).build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
        else startForeground(1, n);
        lm = (LocationManager) getSystemService(LOCATION_SERVICE);
        try {
            if (lm != null) lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, intent != null ? Math.max(1000L, intent.getLongExtra("interval", 2000L)) : 2000L, intent != null ? intent.getFloatExtra("minDist", 0f) : 0f, this, Looper.getMainLooper());
        } catch (SecurityException | IllegalArgumentException e) { stopSelf(); }
        if (intent == null || intent.getBooleanExtra("steps", false)) {
            sm = (SensorManager) getSystemService(SENSOR_SERVICE);
            Sensor s = sm != null ? sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) : null;
            if (s != null) { stepCount = 0; sm.registerListener(this, s, SensorManager.SENSOR_DELAY_NORMAL); }
        }
        return START_STICKY;
    }

    @Override public void onLocationChanged(Location l) { add(new double[] { l.getLatitude(), l.getLongitude(), l.hasAccuracy() ? l.getAccuracy() : 99, l.getTime() }); }
    @Override public void onStatusChanged(String p, int s, Bundle b) {}
    @Override public void onProviderEnabled(String p) {}
    @Override public void onProviderDisabled(String p) {}

    @Override public void onSensorChanged(SensorEvent e) {
        float v = e.values[0];
        if (stepBase < 0) stepBase = v;
        stepCount = Math.max(0, Math.round(v - stepBase));
    }
    @Override public void onAccuracyChanged(Sensor s, int a) {}

    @Override public void onDestroy() {
        running = false;
        try { if (lm != null) lm.removeUpdates(this); } catch (Exception ignored) {}
        try { if (sm != null) sm.unregisterListener(this); } catch (Exception ignored) {}
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent i) { return null; }
}

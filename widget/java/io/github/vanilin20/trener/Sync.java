package io.github.vanilin20.trener;

import android.app.job.*;
import android.content.*;
import android.util.Log;

/** Ходить на сервер, коли є інтернет. Після відкриття апки з віджета перевіряє кілька разів, щоб розв'язана задача швидко з'явилася. */
public class Sync extends JobService {
  private static void plan(Context c, int id, long min) {
    if (new Store(c).code().isEmpty()) return;
    c.getSystemService(JobScheduler.class).schedule(new JobInfo.Builder(id, new ComponentName(c, Sync.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setMinimumLatency(min * 60000).setOverrideDeadline(min * 60000 + 120000).build());
  }
  static void now(Context c) { plan(c, 1, 0); }
  static void soon(Context c) { int id = 10; for (long m : new long[] { 4, 9, 15, 25, 40, 60 }) plan(c, id++, m); }

  @Override public boolean onStartJob(JobParameters j) {
    new Thread(() -> {
      try { Store s = new Store(this); s.sync(); if (s.days().done) for (int i = 10; i < 16; i++) if (i != j.getJobId()) getSystemService(JobScheduler.class).cancel(i); } catch (Exception e) { Log.w("trener", "sync", e); }
      Widget.draw(this); jobFinished(j, false);
    }).start(); return true;
  }
  @Override public boolean onStopJob(JobParameters j) { return false; }
}

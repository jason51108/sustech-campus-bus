package cn.nanke.busmap;
import android.app.*;
import android.os.*;
import android.content.*;
import org.json.*;
import java.net.*;
import java.io.*;
import java.util.concurrent.*;

public final class RideAlert extends Service {
 static RideAlert running;
 long lastModel=0;
 static void adjust(String token,long time,String trip){
  RideAlert a=running;
  if(a==null||a.config==null||a.fired||a.config.optBoolean("on")||!token.equals(a.config.optString("token")))return;
  String locked=a.config.optString("tripId");
  if(!locked.isEmpty()&&!locked.equals(trip))return;
  long now=System.currentTimeMillis();
  if(time<now-30000||time>now+3600000)return;
  try{a.config.put("tripId",trip);}catch(Exception ignored){}
  a.updated=a.lastModel=now;a.due=time;a.near=false;
  a.live=a.config.optBoolean("english")?"Live estimate":"动态预测";
 }
 static volatile String snapshot="";
 static final String STATUS="trip_status", ALERT="trip_alert", CANCEL="cancel";
 static final int INFO=52, NOTICE=53;
 final Handler handler=new Handler(Looper.getMainLooper());
 final ExecutorService fetcher=Executors.newSingleThreadExecutor();
 NotificationManager nm;
 JSONObject config;
 int generation=0;
 boolean fired=false,loading=false;
 long expires,due,updated;
 String message,live="",title="";
 boolean near=false;
 public IBinder onBind(Intent i){return null;}
 public void onCreate(){
  super.onCreate();running=this;nm=getSystemService(NotificationManager.class);
  nm.createNotificationChannel(new NotificationChannel(STATUS,"行程进度",NotificationManager.IMPORTANCE_LOW));
  NotificationChannel c=new NotificationChannel(ALERT,"校巴到站提醒",NotificationManager.IMPORTANCE_HIGH);
  c.enableVibration(true);c.setVibrationPattern(new long[]{0,300,160,420});nm.createNotificationChannel(c);
 }
 Notification notification(boolean urgent){
  PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,Main.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_IMMUTABLE);
  PendingIntent cancel=PendingIntent.getService(this,1,new Intent(this,RideAlert.class).setAction(CANCEL),PendingIntent.FLAG_IMMUTABLE);
  return new Notification.Builder(this,urgent?ALERT:STATUS).setSmallIcon(getApplicationInfo().icon)
   .setContentTitle(title).setContentText(message).setStyle(new Notification.BigTextStyle().bigText(message))
   .setShowWhen(!urgent&&!config.optBoolean("on")&&!fired).setWhen(due).setUsesChronometer(!urgent&&!config.optBoolean("on")&&!fired).setChronometerCountDown(true).setContentIntent(open).setOngoing(!urgent).setAutoCancel(urgent).setOnlyAlertOnce(true)
   .setCategory(Notification.CATEGORY_EVENT).addAction(new Notification.Action.Builder((android.graphics.drawable.Icon)null,"结束提醒",cancel).build()).build();
 }
 public int onStartCommand(Intent intent,int flags,int id){
  if(intent==null||CANCEL.equals(intent.getAction())){stopSelf();return START_NOT_STICKY;}
  try{
   generation++;handler.removeCallbacksAndMessages(null);
   config=new JSONObject(intent.getStringExtra("config"));
   long now=System.currentTimeMillis();
   due=config.getLong("due");expires=Math.min(now+3600000,Math.max(now+300000,due+420000));
   title=config.optBoolean("english")?config.optString("enTitle"):config.getString("line")+" · "+config.getString("name")+(config.getBoolean("on")?" 下车":" 上车");
   lastModel=config.optBoolean("predicted")?now:0;live=lastModel>0?(config.optBoolean("english")?"Live estimate":"动态预测"):"";updated=lastModel;near=fired=loading=false;message="正在核对车辆位置";
   nm.cancel(NOTICE);startForeground(INFO,notification(false));update();poll();
  }catch(Exception e){stopSelf();}
  return START_NOT_STICKY;
 }
 void update(){
  long now=System.currentTimeMillis();
  if(now>expires){stopSelf();return;}
  boolean realtime=!live.isEmpty()&&now-updated<42000;
  boolean soon=realtime?(near||(!config.optBoolean("on")&&now>=due-60000)):now>=due-60000;
  String action=config.optBoolean("english")?(config.optBoolean("on")?"Get ready to exit":"Get ready to board"):config.optBoolean("on")?"请准备下车":"请准备上车";
  long min=(long)Math.ceil((due-now)/60000.0);
  if(!fired){
   message=realtime?live:config.optBoolean("english")?"Estimated · "+Math.max(0,min)+" min":("按计划估算 · "+(min>0?"约 "+min+" 分钟":"已到预计时间"));
   if(!config.optBoolean("on"))message=realtime?live:(config.optBoolean("english")?"Scheduled":"计划到站");
   if(soon){
    message+="，"+action;fired=true;nm.notify(NOTICE,notification(true));
    if(!nm.areNotificationsEnabled()||config.optBoolean("on")==false){
     Vibrator vibrator=getSystemService(Vibrator.class);
     if(vibrator!=null)vibrator.vibrate(VibrationEffect.createWaveform(new long[]{0,300,150,400},-1));
    }
   }
  }
  try{snapshot=new JSONObject().put("on",config.optBoolean("on")).put("title",title).put("text",message).put("due",due).put("tripId",config.optString("tripId")).put("urgent",fired).put("token",config.optString("token")).toString();}catch(Exception ignored){}
  nm.notify(INFO,notification(false));
  handler.postDelayed(this::update,(!fired&&due-now<80000)?1000:5000);
 }
 void poll(){
  if(fired||loading)return;
  loading=true;final int current=generation;
  final boolean onboard=config.optBoolean("on");
  final String endpoint=onboard?"vehicles/all":"arrivals/"+android.net.Uri.encode(config.optJSONArray("stops").optString(config.optInt("target"))); 
  fetcher.execute(()->{
   JSONArray rows=null;
   try{
    HttpURLConnection c=(HttpURLConnection)new URL("https://buseta.sustcra.com/"+endpoint).openConnection();
    c.setConnectTimeout(5000);c.setReadTimeout(6000);c.setUseCaches(false);
    try(BufferedReader reader=new BufferedReader(new InputStreamReader(c.getInputStream(),"UTF-8"))){
     StringBuilder data=new StringBuilder();String line;
     while((line=reader.readLine())!=null)data.append(line);
     rows=onboard?new JSONArray(data.toString()):new JSONObject(data.toString()).getJSONArray("arrivals");
    }finally{c.disconnect();}
   }catch(Exception ignored){}
   final JSONArray result=rows;
   handler.post(()->{
    if(current!=generation)return;
    loading=false;if(result!=null){if(onboard)check(result);else checkArrival(result);}
    handler.postDelayed(this::poll,10000);
   });
  });
 }
  void checkArrival(JSONArray rows){
  long now=System.currentTimeMillis();
  if(now-lastModel<17500)return;
  long best=Long.MAX_VALUE;String id="";
  for(int i=0;i<rows.length();i++){
   JSONObject a=rows.optJSONObject(i);
   if(a==null||!"real_time".equals(a.optString("source"))||!config.optString("direction").equals(a.optString("route_direction_id")))continue;
   if(!config.optString("tripId").isEmpty()&&!config.optString("tripId").equals(a.optString("trip_id")))continue;
   long stamp=now;
   try{stamp=java.time.OffsetDateTime.parse(a.getString("updated_at")).toInstant().toEpochMilli();}catch(Exception ignored){}
   if(Math.abs(stamp-now)>120000)continue;
   int minutes=a.optInt("eta_minutes",-1);
   if(minutes<0)continue;
   long eta=stamp+minutes*60000L;
   double meters=a.optDouble("distance",-1),speed=config.optDouble("speed",0);
   if(meters>0&&speed>0&&minutes>0){
    double seconds=meters/speed+Math.max(0,Math.round(meters/300)-1)*config.optDouble("dwell",14);
    eta+=Math.round(Math.max(-30000,Math.min(30000,(seconds-minutes*60)*450)));
   }
   if(eta<best&&(!config.optString("tripId").isEmpty()||eta>=due-180000)){best=eta;id=a.optString("trip_id");}
  }
  if(best==Long.MAX_VALUE)return;
  try{config.put("tripId",id);}catch(Exception ignored){}
  updated=now;near=false;due=best;
  live=config.optBoolean("english")?"Live estimate":"动态预测";
 }
 void check(JSONArray rows){
  boolean on=config.optBoolean("on");
  String id=config.optString("vehicle");
  JSONArray stops=config.optJSONArray("stops");
  int target=config.optInt("target"),best=999;
  long now=System.currentTimeMillis();
  String text="";boolean close=false;
  for(int i=0;i<rows.length();i++){
   JSONObject v=rows.optJSONObject(i);if(v==null||!v.optBoolean("operating")||!config.optString("direction").equals(v.optString("route_direction_id"))||Math.abs(now-v.optLong("source_time")*1000)>60000)continue;
   if(on&&!id.equals(v.optString("id")))continue;
   JSONObject p=v.optJSONObject("current_position");if(p==null)continue;
   int next=-1;for(int j=0;j<stops.length();j++)if(stops.optString(j).equals(p.optString("next_stop_id"))){next=j;break;}
   if(next<0)continue;
   int left=target-next;
   if(on&&left<0&&next==target+1){close=true;text="实时站序已过目标站，请核对站点";break;}
   if(left<0||left>=best)continue;
   if(!on&&(left>1||now<due-240000))continue;
   best=left;boolean at=p.optString("type").equals("at_stop");
   close=left==0;
   text=close?(at?"实时 · 车辆已到站":"实时 · 下一站即到"):"实时 · "+(left+1)+" 站后到达";
   if(close&&!at&&p.optInt("distance_to_next_stop",-1)>0)text+="，距站约 "+p.optInt("distance_to_next_stop")+" 米";
  }
  live=text;near=close;updated=now;
 }
 public void onDestroy(){
  running=null;generation++;handler.removeCallbacksAndMessages(null);fetcher.shutdownNow();snapshot="";
  nm.cancel(NOTICE);stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();
 }
}

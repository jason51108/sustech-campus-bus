package cn.nanke.busmap;
import android.view.View;import android.view.WindowInsets;import android.view.WindowInsetsController;import android.view.WindowManager;
import android.app.*;import android.os.*;import android.webkit.*;import java.io.*;import java.net.*;
public class Main extends Activity{
 WebView w;
 android.location.LocationManager lm;
 boolean tracking;
 final android.location.LocationListener listener=new android.location.LocationListener(){
 public void onLocationChanged(android.location.Location p){
 if(!tracking||android.os.SystemClock.elapsedRealtimeNanos()-p.getElapsedRealtimeNanos()>120000000000L)return;
 w.evaluateJavascript("positionFix("+p.getLatitude()+","+p.getLongitude()+","+p.getAccuracy()+","+p.getTime()+")",null);}
 public void onProviderDisabled(String s){}
 public void onProviderEnabled(String s){}
 public void onStatusChanged(String s,int i,Bundle b){}
 };
 void locationError(String msg){w.evaluateJavascript("positionError("+org.json.JSONObject.quote(msg)+")",null);}
 void begin(){
 boolean fine=checkSelfPermission("android.permission.ACCESS_FINE_LOCATION")==0;
 if(!fine&&checkSelfPermission("android.permission.ACCESS_COARSE_LOCATION")!=0){
 requestPermissions(new String[]{"android.permission.ACCESS_FINE_LOCATION","android.permission.ACCESS_COARSE_LOCATION"},88);return;}
 lm=(android.location.LocationManager)getSystemService(LOCATION_SERVICE);
 tracking=true;boolean ok=false;
 for(String provider:new String[]{"fused","network","gps"})try{
 if(!lm.isProviderEnabled(provider)||(!fine&&provider.equals("gps")))continue;
 lm.requestLocationUpdates(provider,5000,0,listener);ok=true;
 android.location.Location p=lm.getLastKnownLocation(provider);if(p!=null)listener.onLocationChanged(p);
 }catch(Exception ignored){}
 if(!ok){tracking=false;locationError("请打开系统定位，或手动选择起点");}}
 void halt(){if(lm!=null)lm.removeUpdates(listener);}
 public void onRequestPermissionsResult(int code,String[] keys,int[] results){
 super.onRequestPermissionsResult(code,keys,results);
 if(code==88){if(checkSelfPermission("android.permission.ACCESS_COARSE_LOCATION")==0)begin();else locationError("定位未授权，可手动选择起点");}}
 private void updateInsets(WindowInsets insets){
  if(insets==null)return;
  int top=insets.getSystemWindowInsetTop();
  if(Build.VERSION.SDK_INT>=30){
   top=insets.getInsetsIgnoringVisibility(WindowInsets.Type.statusBars()|WindowInsets.Type.displayCutout()).top;
  }else if(Build.VERSION.SDK_INT>=28&&insets.getDisplayCutout()!=null){
   top=Math.max(top,insets.getDisplayCutout().getSafeInsetTop());
  }
  int statusInset=(int)Math.ceil(top/getResources().getDisplayMetrics().density);
  w.evaluateJavascript("document.documentElement.style.setProperty('--statusInset','"+statusInset+"px')",null);
 }
 private void statusIcons(boolean dark){
  if(Build.VERSION.SDK_INT>=30){
   WindowInsetsController controller=getWindow().getInsetsController();
   if(controller!=null){
    int light=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS;
    controller.setSystemBarsAppearance(dark?0:light,light);
    return;
   }
  }
  View decor=getWindow().getDecorView();
  int flags=decor.getSystemUiVisibility();
  decor.setSystemUiVisibility(dark?flags&~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR:flags|View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
 }
 public class Local{
 @JavascriptInterface public void statusBar(boolean dark){runOnUiThread(()->statusIcons(dark));}
 @JavascriptInterface public boolean systemNight(){
  return (Main.this.getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK)==android.content.res.Configuration.UI_MODE_NIGHT_YES;
 }
 @JavascriptInterface public void correctETA(String token,long time,String trip){runOnUiThread(()->RideAlert.adjust(token,time,trip));}
 @JavascriptInterface public void walkMaps(double a,double b,double c,double d,boolean en){
  if(!(a>22.58&&a<22.63&&c>22.58&&c<22.63&&b>113.97&&b<114.02&&d>113.97&&d<114.02))return;
  runOnUiThread(()->{
   String from=a+","+b,to=c+","+d;
   String[] names=en?new String[]{"Amap","Baidu Maps","Google Maps"}:new String[]{"高德地图","百度地图","Google 地图"};
   String[] apps={"com.autonavi.minimap","com.baidu.BaiduMap","com.google.android.apps.maps"};
   String google="https://www.google.com/maps/dir/?api=1&origin="+from+"&destination="+to+"&travelmode=walking&dir_action=navigate";
   String[] links={"amapuri://route/plan/?sourceApplication=NankeBus&slat="+a+"&slon="+b+"&dlat="+c+"&dlon="+d+"&dev=1&t=2",
   "baidumap://map/direction?origin="+from+"&destination="+to+"&mode=walking&coord_type=wgs84&src=cn.nanke.busmap",google};
   String[] web={"https://uri.amap.com/navigation?from="+b+","+a+"&to="+d+","+c+"&mode=walk&coordinate=wgs84&src=NankeBus",
   "https://api.map.baidu.com/direction?origin=latlng:"+from+"%7Cname:Start&destination=latlng:"+to+"%7Cname:End&mode=walking&region=Shenzhen&coord_type=wgs84&output=html&src=cn.nanke.busmap",google};
   new AlertDialog.Builder(Main.this).setTitle(en?"Open walking directions in":"选择步行导航应用").setItems(names,(dialog,i)->{
    try{startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,android.net.Uri.parse(links[i])).setPackage(apps[i]));}
    catch(Exception ex){
     try{startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,android.net.Uri.parse(web[i])));}
     catch(Exception e){android.widget.Toast.makeText(Main.this,en?"No available map app or browser":"未找到可用地图或浏览器",android.widget.Toast.LENGTH_LONG).show();}
    }
   }).setNegativeButton(en?"Cancel":"取消",null).show();
  });
 }

 @JavascriptInterface public void reminder(String json){runOnUiThread(()->{
  try{
   startForegroundService(new android.content.Intent(Main.this,RideAlert.class).putExtra("config",json));
   if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)
    requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},89);
  }catch(Exception e){w.evaluateJavascript("toast('系统未能启动提醒，请保持应用在前台')",null);}
 });}
 @JavascriptInterface public String rideState(){return RideAlert.snapshot;}
 @JavascriptInterface public void endRide(){runOnUiThread(()->stopService(new android.content.Intent(Main.this,RideAlert.class)));}

 @JavascriptInterface public void locate(){runOnUiThread(()->begin());}
 @JavascriptInterface public void stop(){runOnUiThread(()->{tracking=false;halt();});}
 }

 public void onCreate(Bundle b){
 super.onCreate(b);
 getWindow().setStatusBarColor(android.graphics.Color.TRANSPARENT);
 if(Build.VERSION.SDK_INT>=29)getWindow().setStatusBarContrastEnforced(false);
 if(Build.VERSION.SDK_INT>=28){
  WindowManager.LayoutParams attrs=getWindow().getAttributes();
  attrs.layoutInDisplayCutoutMode=WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
  getWindow().setAttributes(attrs);
 }
 // Extend only the top edge. Keep Android's bottom navigation and IME insets.
 getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
 w=new WebView(this);
 w.setOnApplyWindowInsetsListener((view,insets)->{
  updateInsets(view.getRootWindowInsets());
  return view.onApplyWindowInsets(insets);
 });
 setContentView(w);
 statusIcons(new Local().systemNight());
 w.getSettings().setUserAgentString(w.getSettings().getUserAgentString()+" NankeBusMap/2.1 (cn.nanke.busmap)");w.getSettings().setJavaScriptEnabled(true);w.getSettings().setDomStorageEnabled(true);w.getSettings().setAllowFileAccess(false);
 if(Build.VERSION.SDK_INT>=33)w.getSettings().setAlgorithmicDarkeningAllowed(false);
 w.addJavascriptInterface(new Local(),"Local");w.setWebViewClient(new WebViewClient(){
 public void onPageFinished(WebView view,String url){updateInsets(view.getRootWindowInsets());}

 public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
 public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
 String u=r.getUrl().toString();
 if(!u.startsWith("https://bus.local/"))return new WebResourceResponse("text/plain","UTF-8",null);
 String p=r.getUrl().getPath().substring(1);
 if(p.startsWith("fonts/")){
 if(!p.endsWith("0-255.pbf"))return new WebResourceResponse("application/x-protobuf",null,new ByteArrayInputStream(new byte[0]));
 p="gl/"+(p.contains("Italic")?"Italic":p.contains("Medium")?"Medium":p.contains("Bold")?"Bold":"Regular")+".pbf";
 }else if(p.startsWith("api/"))p=u.substring(18);
 
 try{
 if(p.equals("mapUpdate")){
 String query="[out:json][timeout:25];(way[highway](22.593,113.986,22.613,114.004);way[building](22.593,113.986,22.613,114.004);way[natural=water](22.593,113.986,22.613,114.004);way[leisure](22.593,113.986,22.613,114.004);way[waterway](22.593,113.986,22.613,114.004););out geom;";
 HttpURLConnection map=(HttpURLConnection)new URL("https://overpass.openstreetmap.fr/api/interpreter?data="+URLEncoder.encode(query,"UTF-8")).openConnection();
 map.setConnectTimeout(7000);map.setReadTimeout(26000);map.setRequestProperty("User-Agent","NankeBusMap/2.1");
 return new WebResourceResponse("application/json","UTF-8",map.getInputStream());}
 if(p.startsWith("api/")){
 HttpURLConnection c=(HttpURLConnection)new URL("https://buseta.sustcra.com/"+p.substring(4)).openConnection();
 c.setConnectTimeout(6000);c.setReadTimeout(7000);c.setUseCaches(false);
 return new WebResourceResponse("application/json","UTF-8",c.getInputStream());}
 if(p.endsWith(".pbf")||p.endsWith(".png"))return new WebResourceResponse(p.endsWith(".png")?"image/png":"application/x-protobuf",null,getAssets().open(p));
 return new WebResourceResponse(p.endsWith("html")?"text/html":p.endsWith("js")?"application/javascript":p.endsWith("css")?"text/css":"application/json","UTF-8",getAssets().open(p));
 }catch(Exception e){return new WebResourceResponse("text/plain","UTF-8",null);}
 }});
 w.loadUrl("https://bus.local/index.html");}
 public void onBackPressed(){w.evaluateJavascript("back()",x->{if(!"true".equals(x))finish();});}
 protected void onPause(){halt();w.onPause();super.onPause();}
 private void syncTheme(){if(w!=null)w.evaluateJavascript("if(typeof applyTheme==='function')applyTheme()",null);}
 @Override public void onConfigurationChanged(android.content.res.Configuration config){
  super.onConfigurationChanged(config);
  syncTheme();
 }
 protected void onResume(){super.onResume();w.onResume();syncTheme();if(tracking)begin();}
}







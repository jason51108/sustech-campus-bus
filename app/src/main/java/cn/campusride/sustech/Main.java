package cn.campusride.sustech;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Collections;
public class Main extends Activity {
 WebView w;
 // Only these read-only campus endpoints may be requested from the local page.
 private WebResourceResponse busData(String path,String query){
  HttpURLConnection conn=null;
  try{
   if(!path.matches("vehicles|stops|routes|schedules|arrivals/[a-zA-Z0-9_-]+"))throw new IOException();
   if(query!=null&&(!path.equals("schedules")||!query.matches("date=[0-9]{4}-[0-9]{2}-[0-9]{2}")))throw new IOException();
   URL url=new URL("https://buseta.sustcra.com/"+path+(query==null?"":"?"+query));
   conn=(HttpURLConnection)url.openConnection();
   conn.setConnectTimeout(4000);
   conn.setReadTimeout(4000);
   conn.setInstanceFollowRedirects(false);
   conn.setUseCaches(false);
   conn.setRequestProperty("Accept","application/json");
   conn.setRequestProperty("User-Agent","CampusRide/2.2.0 (cn.campusride.sustech)");
   if(conn.getResponseCode()!=200)throw new IOException();
   ByteArrayOutputStream buf=new ByteArrayOutputStream();
   try(InputStream in=conn.getInputStream()){
    byte[] data=new byte[8192];
    int n;
    while((n=in.read(data))!=-1){
     if(buf.size()+n>2097152)throw new IOException();
     buf.write(data,0,n);
    }
   }
   return new WebResourceResponse("application/json","UTF-8",200,"OK",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(buf.toByteArray()));
  }catch(IOException e){
   return new WebResourceResponse("text/plain","UTF-8",503,"Unavailable",Collections.singletonMap("Cache-Control","no-store"),null);
  }finally{if(conn!=null)conn.disconnect();}
 }
 public void onCreate(Bundle b){
  super.onCreate(b);
  getWindow().setStatusBarColor(0xffecf4ff);
  getWindow().getDecorView().setSystemUiVisibility(8192);
  w=new WebView(this);
  setContentView(w);
  WebSettings s=w.getSettings();
  s.setJavaScriptEnabled(true);
  s.setDomStorageEnabled(true);
  s.setAllowFileAccess(false);
  s.setAllowContentAccess(false);
  s.setUserAgentString(s.getUserAgentString()+" CampusRide/2.2.0 (cn.campusride.sustech)");
  s.setTextZoom(100);
  w.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
    if("https".equals(r.getUrl().getScheme())&&r.hasGesture())
     try{startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,r.getUrl()));}catch(Exception ignored){}
    return true;
   }
   public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
    if(!"appassets.androidplatform.net".equals(r.getUrl().getHost()))return null;
    String f=r.getUrl().getPath().substring(1);
    if(f.startsWith("data/"))return busData(f.substring(5),r.getUrl().getEncodedQuery());
    if(f.matches("[a-zA-Z0-9.]+"))try{
     String type=f.endsWith(".html")?"text/html":f.endsWith(".css")?"text/css":f.endsWith(".js")?"application/javascript":"application/json";
     return new WebResourceResponse(type,"UTF-8",getAssets().open(f));
    }catch(IOException ignored){}
    return new WebResourceResponse("text/plain","UTF-8",null);
   }
  });
  w.loadUrl("https://appassets.androidplatform.net/index.html");
 }
 public void onBackPressed(){w.evaluateJavascript("window.backPanel && backPanel()", value->{if(!"true".equals(value))finish();});}
 protected void onPause(){w.evaluateJavascript("window.pauseBus && pauseBus()",null);w.onPause();super.onPause();}
 protected void onResume(){super.onResume();w.onResume();w.evaluateJavascript("window.resumeBus && resumeBus()",null);}
 protected void onDestroy(){w.destroy();super.onDestroy();}
}


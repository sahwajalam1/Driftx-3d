package com.umar.driftx;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.Toast;
import android.util.Base64;
import java.io.*;
import java.util.*;

public final class GameActivity extends Activity {
  private static final String HOST="appassets.androidplatform.net";
  private WebView game;
  private byte[] pending;
  private void immersive(){
    getWindow().getDecorView().setSystemUiVisibility(5894);
  }
  private static boolean local(Uri uri){
    return "https".equals(uri.getScheme())&&HOST.equals(uri.getHost())&&uri.getPort()==-1;
  }
  private static String mime(String path){
    if(path.endsWith(".html"))return "text/html";
    if(path.endsWith(".js"))return "application/javascript";
    if(path.endsWith(".wasm"))return "application/wasm";
    if(path.endsWith(".json"))return "application/json";
    if(path.endsWith(".glb"))return "model/gltf-binary";
    if(path.endsWith(".png"))return "image/png";
    if(path.endsWith(".jpg"))return "image/jpeg";
    if(path.endsWith(".txt")||path.endsWith(".md"))return "text/plain";
    return "application/octet-stream";
  }
  private final class LocalClient extends WebViewClient {
    @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
      return !local(req.getUrl());
    }
    @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
      Uri url=req.getUrl();
      if("wss".equals(url.getScheme()))return null;
      String path=url.getPath();
      if(local(url)&&path!=null&&path.matches("/[a-zA-Z0-9_./-]+")&&!path.contains("..")){
        try{
          String name=path.substring(1);
          org.json.JSONObject files=active;
          String digest=files==null?"":files.optString(name,"");
          File file=new File(store,digest);
          InputStream stream=file.isFile()?new FileInputStream(file):getAssets().open(name);
          String type=mime(path);
          Map<String,String> headers=new HashMap<>();
          headers.put("Content-Length",String.valueOf(stream.available()));
          return new WebResourceResponse(type,type.startsWith("text/")?"UTF-8":null,200,"OK",headers,stream);
        }catch(IOException ignored){}
      }
      return new WebResourceResponse("text/plain","UTF-8",404,"Missing",null,new ByteArrayInputStream(new byte[0]));
    }
  }
  // Only paired game resources can be updated. No APK, DEX or native code is downloaded.
  private final java.util.concurrent.atomic.AtomicBoolean busy=new java.util.concurrent.atomic.AtomicBoolean();
  private volatile org.json.JSONObject active;
  private android.content.SharedPreferences prefs;
  private File store;
  private static String hex(byte[] bytes){
    StringBuilder out=new StringBuilder();
    for(byte b:bytes)out.append(Integer.toHexString(256+(b&255)).substring(1));
    return out.toString();
  }
  private String hash(InputStream in,OutputStream out)throws Exception{
    java.security.MessageDigest md=java.security.MessageDigest.getInstance("SHA-256");
    byte[] buf=new byte[65536];int n,total=0;
    try(InputStream src=in){
      while((n=src.read(buf))!=-1){
        if((total+=n)>110000000)throw new IOException("File too large");
        md.update(buf,0,n);if(out!=null)out.write(buf,0,n);
      }
    }
    return hex(md.digest());
  }
  private boolean validIP(String ip){
    if(!ip.matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}"))return false;
    String[] p=ip.split("\\.");
    for(String part:p)if(Integer.parseInt(part)>255||!Integer.toString(Integer.parseInt(part)).equals(part))return false;
    return ip.startsWith("192.168.")||ip.startsWith("10.")||p[0].equals("172")&&Integer.parseInt(p[1])>=16&&Integer.parseInt(p[1])<=31;
  }
  private java.net.HttpURLConnection open(String ip,String path)throws Exception{
    if(!validIP(ip))throw new IOException("Private IP required");
    java.net.HttpURLConnection c=(java.net.HttpURLConnection)new java.net.URL("http://"+ip+":8758/"+path).openConnection();
    c.setInstanceFollowRedirects(false);c.setUseCaches(false);c.setConnectTimeout(3000);c.setReadTimeout(18000);
    if(c.getResponseCode()!=200){c.disconnect();throw new IOException("Not ready");}
    return c;
  }
  private void message(String text){runOnUiThread(()->Toast.makeText(this,text,Toast.LENGTH_SHORT).show());}
  private boolean filesMatch(String body)throws Exception{
    return body.equals(prefs.getString("current",""))&&active.toString().equals(new org.json.JSONObject(body).getJSONObject("files").toString());
  }
  private void sync(boolean manual){
    final String ip=prefs.getString("ip",""),key=prefs.getString("key","");
    if(ip.isEmpty()||key.isEmpty()||!busy.compareAndSet(false,true))return;
    new Thread(()->{
      try{
        byte[] random=new byte[16];new java.security.SecureRandom().nextBytes(random);
        String nonce=hex(random);
        java.net.HttpURLConnection c=open(ip,"manifest?"+nonce);
        byte[] raw;String signature;
        try{
          signature=c.getHeaderField("X-DX-Tag");
          if(c.getContentLength()<1||c.getContentLength()>65536)throw new IOException();
          raw=new byte[c.getContentLength()];
          try(DataInputStream stream=new DataInputStream(c.getInputStream())){stream.readFully(raw);}
        }finally{c.disconnect();}
        javax.crypto.Mac mac=javax.crypto.Mac.getInstance("HmacSHA256");
        mac.init(new javax.crypto.spec.SecretKeySpec(key.getBytes("UTF-8"),"HmacSHA256"));
        mac.update(nonce.getBytes("UTF-8"));
        if(signature==null||!java.security.MessageDigest.isEqual(hex(mac.doFinal(raw)).getBytes("UTF-8"),signature.getBytes("UTF-8")))throw new IOException("Pairing failed");
        String body=new String(raw,"UTF-8");
        if(active!=null&&filesMatch(body)){if(manual)message("Already up to date");return;}
        org.json.JSONObject release=new org.json.JSONObject(body),files=release.getJSONObject("files");
        if(!files.has("index.html")||files.length()>250)throw new IOException();
        Iterator<String> it=files.keys();
        while(it.hasNext()){
          String name=it.next(),id=files.getString(name);
          if(!name.matches("[a-zA-Z0-9_./-]+")||name.contains("..")||!id.matches("[0-9a-f]{64}"))throw new IOException();
          File dest=new File(store,id);
          if(dest.isFile()||id.equals(prefs.getString("bundled."+name,"")))continue;
          try{
            String shipped=hash(getAssets().open(name),null);
            prefs.edit().putString("bundled."+name,shipped).apply();
            if(shipped.equals(id))continue;
          }catch(FileNotFoundException missing){}
          File tmp=new File(store,"partial");
          java.net.HttpURLConnection download=open(ip,"asset/"+name);
          try(FileOutputStream out=new FileOutputStream(tmp)){
            if(!id.equals(hash(download.getInputStream(),out)))throw new IOException();
          }finally{download.disconnect();}
          if(!tmp.renameTo(dest))throw new IOException();
        }
        if(!key.equals(prefs.getString("key","")))return;
        if(!prefs.edit().putString("current",body).commit())throw new IOException();
        runOnUiThread(()->{
          if(isDestroyed())return;
          game.evaluateJavascript("!document.body.classList.contains('play')&&!document.querySelector('dialog[open]')",r->{
            if("true".equals(r)){active=files;game.reload();message("Laptop build applied");}
            else message("Update ready. Reopen DRIFTX.");
          });
        });
      }catch(Exception e){if(manual)message("Check laptop IP, pairing code and Wi-Fi");}
      finally{busy.set(false);}
    }).start();
  }
  private void pair(){
    android.widget.LinearLayout fields=new android.widget.LinearLayout(this);fields.setOrientation(1);fields.setPadding(40,8,40,8);
    android.widget.EditText ip=new android.widget.EditText(this),key=new android.widget.EditText(this);
    ip.setSingleLine();ip.setHint("Laptop IPv4");ip.setText(prefs.getString("ip",""));
    key.setSingleLine();key.setHint("Pairing code (first time)");key.setInputType(129);
    fields.addView(ip);fields.addView(key);
    new android.app.AlertDialog.Builder(this).setTitle("DRIFTX • Laptop Sync").setMessage("Run UPDATE.bat on your laptop. Use trusted Wi-Fi. Leave code blank to reuse it.")
      .setView(fields).setPositiveButton("Sync",(d,w)->{
        String a=ip.getText().toString().trim(),b=key.getText().toString().trim().toLowerCase(Locale.ROOT);
        if(b.isEmpty())b=prefs.getString("key","");
        if(!validIP(a)||!b.matches("[0-9a-f]{24}")){message("Enter the private IP and 24-character code");return;}
        prefs.edit().putString("ip",a).putString("key",b).apply();sync(true);
      }).setNeutralButton("Use bundled",(d,w)->{
        if(busy.get()){message("Wait for sync to finish");return;}
        prefs.edit().remove("ip").remove("key").remove("current").apply();active=null;game.reload();
      }).setNegativeButton("Cancel",null).show();
  }

  private final class CameraExport {
    @JavascriptInterface public void pairLaptop(){runOnUiThread(()->pair());}
    @JavascriptInterface public void checkLaptop(){sync(false);}
    @JavascriptInterface public void save(String raw){
      if(raw==null||raw.length()>24000000)return;
      final byte[] data;
      try{data=Base64.decode(raw,Base64.DEFAULT);}catch(IllegalArgumentException e){return;}
      if(data.length<8||data[0]!=(byte)137||data[1]!=80||data[2]!=78||data[3]!=71)return;
      runOnUiThread(()->{
        if(pending!=null)return;
        pending=data;
        Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/png").putExtra(Intent.EXTRA_TITLE,"DRIFTX.png");
        try{startActivityForResult(i,5);}catch(Exception e){pending=null;Toast.makeText(GameActivity.this,"File picker unavailable",Toast.LENGTH_SHORT).show();}
      });
    }
  }
  @Override protected void onActivityResult(int code,int result,Intent data){
    super.onActivityResult(code,result,data);
    if(code!=5)return;
    byte[] bytes=pending;pending=null;
    if(result!=RESULT_OK||bytes==null||data==null||data.getData()==null)return;
    try(OutputStream out=getContentResolver().openOutputStream(data.getData())){
      if(out!=null)out.write(bytes);
    }catch(IOException e){Toast.makeText(this,"Unable to save photo",Toast.LENGTH_SHORT).show();}
  }
  @Override public void onCreate(Bundle saved){
    super.onCreate(saved);
    immersive();
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    prefs=getSharedPreferences("laptop",MODE_PRIVATE);
    store=new File(getFilesDir(),"releases");store.mkdirs();
    try{active=new org.json.JSONObject(prefs.getString("current","")).getJSONObject("files");}catch(Exception ignored){}
    game=new WebView(this);
    game.setBackgroundColor(0xff090e18);
    game.setOverScrollMode(View.OVER_SCROLL_NEVER);
    WebSettings s=game.getSettings();
    s.setCacheMode(WebSettings.LOAD_NO_CACHE);s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);s.setAllowContentAccess(false);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setSupportZoom(false);s.setUseWideViewPort(true);
    game.setWebViewClient(new LocalClient());game.setWebChromeClient(new WebChromeClient());
    game.addJavascriptInterface(new CameraExport(),"DXPhoto");
    setContentView(game);
    game.loadUrl("https://"+HOST+"/index.html");
  }
  @Override public void onWindowFocusChanged(boolean focus){super.onWindowFocusChanged(focus);if(focus)immersive();}
  @Override protected void onPause(){if(game!=null){game.evaluateJavascript("window.DXAudio?.hush();window.dispatchEvent(new Event('blur'))",null);game.onPause();}super.onPause();}
  @Override protected void onResume(){super.onResume();if(game!=null){game.onResume();immersive();}}
  @Override public void onBackPressed(){
    if(game.canGoBack()){game.goBack();return;}
    game.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(d){if(d.id==='hub'&&document.body.classList.contains('play'))document.getElementById('toGarage')?.click();else d.close();return true}if(document.body.classList.contains('photo')){document.getElementById('ph-done').click();return true}if(document.body.classList.contains('play')){document.getElementById('leaveRace').click();return true}return false})()",r->{if(!"true".equals(r))finish();});
  }
  @Override protected void onDestroy(){if(game!=null){game.destroy();game=null;}super.onDestroy();}
}

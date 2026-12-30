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
    if(path.endsWith(".txt")||path.endsWith(".md"))return "text/plain";
    return "application/octet-stream";
  }
  private final class LocalClient extends WebViewClient {
    @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
      return !local(req.getUrl());
    }
    @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
      Uri url=req.getUrl();
      String path=url.getPath();
      if(local(url)&&path!=null&&path.matches("/[a-zA-Z0-9_./-]+")&&!path.contains("..")){
        try{
          InputStream stream=getAssets().open(path.substring(1));
          String type=mime(path);
          Map<String,String> headers=new HashMap<>();
          headers.put("Content-Length",String.valueOf(stream.available()));
          return new WebResourceResponse(type,type.startsWith("text/")?"UTF-8":null,200,"OK",headers,stream);
        }catch(IOException ignored){}
      }
      return new WebResourceResponse("text/plain","UTF-8",404,"Missing",null,new ByteArrayInputStream(new byte[0]));
    }
  }
  private final class CameraExport {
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
    game=new WebView(this);
    game.setBackgroundColor(0xff090e18);
    game.setOverScrollMode(View.OVER_SCROLL_NEVER);
    WebSettings s=game.getSettings();
    s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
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

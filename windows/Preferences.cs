using System;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Windows.Forms;

namespace AramVn {
  partial class Main {
    bool peeking,clientSeen;
    DateTime lastClient=DateTime.MinValue;
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern short GetAsyncKeyState(int key);
    string Corner {
      get {return (currentScene=="lobby"||phase=="ChampSelect")&&options.lobbyCorner!="same"?
        options.lobbyCorner:options.overlayCorner;}
    }
    void CheckPeek(){
      if(peeking&&(GetAsyncKeyState(0x70+options.shortcuts[0]-1)&0x8000)==0){
        peeking=false;HideFloat(false);
      }
    }
    void Rebind(){
      if(Program.Test)return;
      for(int i=8;i<=10;i++)Win.UnregisterHotKey(Handle,i);
      RegisterShortcuts();
    }
    void CheckClientExit(){
      if(lcuConnected||liveConnected||currentScene!=""){
        clientSeen=true;lastClient=DateTime.UtcNow;
      }else if(clientSeen&&options.exitWithClient&&options.lcu&&!checking&&!InMatchPhase()
           &&(DateTime.UtcNow-lastClient).TotalSeconds>90){
        exiting=true;Close();
      }
    }
    // Import only display preferences, never automatic actions, diagnostics or game identity.
    void ApplyDisplay(string json){
      var prefs=Program.Json.Deserialize<Options>(json);
      if(prefs==null)throw new InvalidDataException();
      if(new[]{"tr","tl","br","free"}.Contains(prefs.overlayCorner))options.overlayCorner=prefs.overlayCorner;
      if(new[]{"same","tr","tl","br"}.Contains(prefs.lobbyCorner))options.lobbyCorner=prefs.lobbyCorner;
      if(new[]{"sm","md","lg"}.Contains(prefs.overlaySize))options.overlaySize=prefs.overlaySize;
      if(new[]{"smart","both","panel"}.Contains(prefs.cards))options.cards=prefs.cards;
      if(new[]{40,60,120}.Contains(prefs.period))options.period=prefs.period;
      if(prefs.flashSlot=="D"||prefs.flashSlot=="F")options.flashSlot=prefs.flashSlot;
      options.opacity=Math.Min(100,Math.Max(65,prefs.opacity));
      options.hold=prefs.hold;options.positionLock=prefs.positionLock;
      if(prefs.shortcuts!=null&&prefs.shortcuts.Length==3&&prefs.shortcuts.All(k=>k>=5&&k<=11)&&prefs.shortcuts.Distinct().Count()==3){
        var before=options.shortcuts;
        options.shortcuts=prefs.shortcuts;
        Rebind();
        if(badKeys.Count>0){
          options.shortcuts=before;Rebind();
          Send(new{type="toast",text="Phím tắt trùng, đã giữ phím cũ."});
        }
      }
    }
    bool PreferencesMessage(string msg,Surface from){
      if(Program.Test||msg.Length>65536)return false;
      try{
        if(msg=="netPreset"){
          options.overlaySize="sm";options.overlayCorner="tr";options.lobbyCorner="same";
          options.cards="smart";options.period=60;options.detect=true;options.ocr=true;
          options.autoLobby=true;options.autoHide=true;options.examples=false;options.autoSpells=false;
          options.hold=false;options.positionLock=true;options.opacity=95;options.exitWithClient=false;
          if(!options.lcu){options.lcu=true;ConnectEvents();}
          suppressed=false;Rebind();grabber.RequestNext();
        }else if(msg=="positionLock:1"||msg=="positionLock:0")options.positionLock=msg.EndsWith("1");
        else if(msg=="hold:1"||msg=="hold:0")options.hold=msg.EndsWith("1");
        else if(msg=="exitWithClient:1"||msg=="exitWithClient:0"){
          options.exitWithClient=msg.EndsWith("1");lastClient=DateTime.UtcNow;
        }else if(msg.StartsWith("period:")){
          int value;
          if(int.TryParse(msg.Substring(7),out value)&&new[]{40,60,120}.Contains(value))options.period=value;
        }else if(msg.StartsWith("lobbyCorner:")){
          var value=msg.Substring(12);
          if(new[]{"tr","tl","br","same"}.Contains(value))options.lobbyCorner=value;
        }else if(msg=="profileOpen"){
          using(var file=new OpenFileDialog{Filter="ARAM Mayhem VN (*.json)|*.json",CheckFileExists=true}){
            if(file.ShowDialog(from)!=DialogResult.OK)return true;
            if(new FileInfo(file.FileName).Length>65536)throw new InvalidDataException();
            from.Send(new{type="profile",json=File.ReadAllText(file.FileName)});
          }
          return true;
        }else if(msg.StartsWith("profileSave:")&&msg.Length<65536){
          using(var file=new SaveFileDialog{Filter="ARAM Mayhem VN (*.json)|*.json",
              FileName="ARAM-VN-profile.json",DefaultExt="json",AddExtension=true,OverwritePrompt=true}){
            if(file.ShowDialog(from)!=DialogResult.OK)return true;
            File.WriteAllText(file.FileName,msg.Substring(12));
            from.Send(new{type="toast",text="Đã xuất cấu hình."});
          }
          return true;
        }else if(msg.StartsWith("profileApply:")&&msg.Length<1000)ApplyDisplay(msg.Substring(13));
        else return false;
        ApplyOverlayLayout(false);
        overlay.Opacity=options.opacity*.01;overlay.ClickThrough(locked);
        SaveOptions();State();
      }catch(Exception){from.Send(new{type="toast",text="Không đọc hoặc ghi được cấu hình."});}
      return true;
    }
  }
}

using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace AramVn {
  // Only the signed-in client's own history. Never return credentials, account
  // numbers or other participants to the browser.
  static partial class LiveClient {
    internal sealed class Player {
      internal string Puuid, Summoner, Display, Key;
    }
    internal sealed class PersonalGame {
      public string id,champion,result;
      public long start;
      public int seconds,k,d,a,cs,damage;
      public List<string> items=new List<string>(),augments=new List<string>();
    }
    static Dictionary<string,object> ObjectOf(object o){return o as Dictionary<string,object>;}
    static object At(object o,string field){
      object value;
      var map=ObjectOf(o);
      return map!=null&&map.TryGetValue(field,out value)?value:null;
    }
    static string TextOf(object o,string key){
      return (Convert.ToString(At(o,key),CultureInfo.InvariantCulture)??"").Trim();
    }
    static int CountOf(object o,string key){return Math.Max(0,ToInt(At(o,key)));}
    static string AccountKey(string id){
      using(var hash=SHA256.Create())return BitConverter.ToString(hash.ComputeHash(Encoding.UTF8.GetBytes("aram-vn/account/"+id))).Replace("-","").ToLowerInvariant();
    }
    internal static Player ParsePlayer(object o){
      var p=new Player{Puuid=TextOf(o,"puuid"),Summoner=TextOf(o,"summonerId")};
      if(p.Puuid=="00000000-0000-0000-0000-000000000000"||p.Puuid=="0")p.Puuid="";
      if(p.Summoner=="0")p.Summoner="";
      if(p.Puuid.Length==0&&p.Summoner.Length==0)return null;
      var name=TextOf(o,"gameName");var tag=TextOf(o,"tagLine");
      if(name.Length==0)name=TextOf(o,"displayName");
      p.Display=name.Length==0?"Tài khoản đang chơi":name+(tag.Length==0?"":"#"+tag);
      p.Key=AccountKey(p.Puuid.Length>0?p.Puuid:"summoner-"+p.Summoner);
      return p;
    }
    static bool BelongsTo(object row,Player p){
      string puuid=TextOf(row,"puuid");
      if(puuid.Length>0&&p.Puuid.Length>0)return p.Puuid==puuid;
      return p.Summoner.Length>0&&TextOf(row,"summonerId")==p.Summoner;
    }
    // Kiwi is the game mode behind Mayhem (queue 2400).
    static bool MayhemGame(object match){
      return CountOf(match,"queueId")==2400||TextOf(match,"gameMode").Equals("KIWI",StringComparison.OrdinalIgnoreCase);
    }
    internal static PersonalGame ReadGame(object match,Player p,bool ownSummary){
      if(!MayhemGame(match)||p==null)return null;
      var parts=At(match,"participants") as IList;
      if(parts==null||parts.Count==0)return null;
      int mine=0;
      bool hasIdentity=false;
      var identities=At(match,"participantIdentities") as IList;
      if(identities!=null)foreach(object person in identities){
        object player=At(person,"player")??person;
        if(TextOf(player,"puuid").Length>0||TextOf(player,"summonerId").Length>0)hasIdentity=true;
        if(BelongsTo(player,p)){mine=CountOf(person,"participantId");break;}
      }
      object target=null;
      foreach(object row in parts){
        if(mine!=0&&CountOf(row,"participantId")==mine||BelongsTo(row,p)){target=row;break;}
      }
      // The scoped current-summoner endpoint may return exactly one participant
      // without identities. Never use that fallback on a full game response.
      if(target==null&&ownSummary&&parts.Count==1&&!hasIdentity&&TextOf(parts[0],"puuid")==""&&TextOf(parts[0],"summonerId")=="")
        target=parts[0];
      object stats=At(target,"stats")??target;
      ulong id;long stamp;
      if(stats==null||CountOf(target,"championId")==0||!ulong.TryParse(TextOf(match,"gameId"),out id)||id==0||
         !long.TryParse(TextOf(match,"gameCreation"),out stamp)||stamp<=0)return null;
      if(stamp<100000000000)stamp*=1000;
      var win=TextOf(stats,"win").ToLowerInvariant();
      // A stopped custom KIWI game can still give the participant a win/loss flag.
      bool aborted=TextOf(match,"endOfGameResult").StartsWith("Abort",StringComparison.OrdinalIgnoreCase);
      var g=new PersonalGame{id=id.ToString(CultureInfo.InvariantCulture),start=stamp,seconds=CountOf(match,"gameDuration"),
        champion=TextOf(target,"championId"),k=CountOf(stats,"kills"),d=CountOf(stats,"deaths"),a=CountOf(stats,"assists"),
        damage=CountOf(stats,"totalDamageDealtToChampions"),cs=CountOf(stats,"totalMinionsKilled")+CountOf(stats,"neutralMinionsKilled"),
        result=aborted?"aborted":win=="true"||win=="win"?"win":win=="false"||win=="fail"||win=="loss"?"loss":"unknown"};
      for(int i=0;i<6;i++)if(CountOf(stats,"item"+i)>0)g.items.Add(TextOf(stats,"item"+i));
      for(int i=1;i<=6;i++){
        var aug=CountOf(stats,"playerAugment"+i);
        if(aug==0)aug=CountOf(target,"playerAugment"+i);
        if(aug>0)g.augments.Add(aug.ToString(CultureInfo.InvariantCulture));
      }
      return g;
    }
    static object GetHistoryPart(LockfileInfo file,string path){
      var data=RequestLocal("https://127.0.0.1:"+file.Port+path,"GET",file.Password,null,2500);
      return new JavaScriptSerializer{MaxJsonLength=8000000}.DeserializeObject(data);
    }
    internal static Player CurrentPlayer(LockfileInfo file){
      return file==null?null:ParsePlayer(GetHistoryPart(file,"/lol-summoner/v1/current-summoner"));
    }
    internal static List<PersonalGame> ReadRecent(LockfileInfo file,Player p,Func<bool> stop){
      const string endpoint="/lol-match-history/v1/products/lol/current-summoner/matches";
      object data;
      try{data=GetHistoryPart(file,endpoint+"?begIndex=0&endIndex=20");}
      catch(System.Net.WebException){data=GetHistoryPart(file,endpoint);}
      var rows=(At(At(data,"games"),"games")??At(data,"games")??data) as IList;
      if(rows==null)throw new FormatException();
      var games=new List<PersonalGame>();
      int lookups=0,scanned=0;
      foreach(var row in rows){
        if(stop()||++scanned>20)break;
        ulong gameId;
        if(!MayhemGame(row)||!ulong.TryParse(TextOf(row,"gameId"),out gameId)||gameId==0)continue;
        var game=ReadGame(row,p,true);
        if((game==null||game.result!="aborted"&&game.augments.Count==0)&&lookups++<5){
          try{
            var full=ReadGame(GetHistoryPart(file,"/lol-match-history/v1/games/"+gameId),p,false);
            if(full!=null&&full.id==gameId.ToString()&&(game==null||full.augments.Count>0))game=full;
          }catch{ /* the authenticated summary is still useful */ }
        }
        if(game!=null&&!games.Any(g=>g.id==game.id))games.Add(game);
      }
      return games;
    }
  }

  partial class Main {
    // Optional integration check against the signed-in client. Use the isolated
    // test WebView and return counts only; do not log player names or game IDs.
    async Task CheckConnectedClient(){
      var snapshot=await Task.Run(()=>LiveClient.Poll(true,false,false));
      if(!snapshot.LcuConnected)throw new InvalidOperationException("League Client chưa kết nối");
      PublishLive(snapshot,true);
      if(InMatchPhase()){
        Program.Log("PASS LCU game phase "+snapshot.Phase+" (history deferred)");
        return;
      }
      var file=await Task.Run(()=>LiveClient.ReadLockfile());
      var who=await Task.Run(()=>LiveClient.CurrentPlayer(file));
      if(who==null)throw new InvalidOperationException("Chưa đăng nhập League Client");
      var recent=await Task.Run(()=>LiveClient.ReadRecent(file,who,()=>closing));
      var after=await Task.Run(()=>LiveClient.CurrentPlayer(file));
      if(after==null||after.Key!=who.Key)throw new InvalidOperationException("Tài khoản đã thay đổi");
      var view=Web.CoreWebView2;
      if(await view.ExecuteScriptAsync("!!document.querySelector('.live-pill')")!="true")
        throw new Exception("No LCU status on main page");
      await view.ExecuteScriptAsync("document.querySelector('nav [data-id=history]').click()");
      var testKey=new string('0',64);
      Send(new{type="identity",key=testKey,name="Test"});
      Send(new{type="historyGames",key=testKey,games=recent});
      string result="";int excluded=recent.Count(g=>g.result=="aborted");
      string expected=Program.Json.Serialize(new object[]{recent.Count,excluded,true});
      for(int i=0;i<40;i++){
        await Task.Delay(50);
        result=await view.ExecuteScriptAsync("[document.querySelectorAll('.game-record').length,document.querySelectorAll('.game-record.aborted').length,document.querySelector('.history-bar p')?.textContent.includes('Đã đồng bộ')]");
        if(result==expected)break;
      }
      if(result!=expected)throw new Exception("History UI count mismatch");
      Program.Log("PASS real LCU + WebView, phase="+snapshot.Phase+" history="+recent.Count+" aborted="+excluded+
        " with items="+recent.Count(x=>x.items.Count>0)+" with augments="+recent.Count(x=>x.augments.Count>0));
    }

    void TestMatchHistory(){
      var me=LiveClient.ParsePlayer(Program.Json.DeserializeObject(
        Program.Json.Serialize(new{puuid="account-a",gameName="Tên",tagLine="VN2"})));
      var p2=LiveClient.ParsePlayer(Program.Json.DeserializeObject(Program.Json.Serialize(new{puuid="account-b",gameName="Tên",tagLine="VN1"})));
      object game=Program.Json.DeserializeObject(Program.Json.Serialize(new{
        queueId=2400,gameId=9876543210L,gameCreation=1782000000000L,gameDuration=1043,
        participantIdentities=new[]{new{participantId=1,player=new{puuid="other"}},new{participantId=3,player=new{puuid="account-a"}}},
        participants=new object[]{new{participantId=1,championId=11,stats=new{win=false}},
          new{participantId=3,championId=22,stats=new{win=true,kills=8,deaths=3,assists=10,item0=3032,playerAugment2=2072}}}
      }));
      var r=LiveClient.ReadGame(game,me,false);
      if(r==null||r.k!=8||r.id!="9876543210"||r.result!="win"||r.champion!="22"||r.augments.Single()!="2072"||
          me.Display!="Tên#VN2"||p2.Key==me.Key||LiveClient.ReadGame(game,p2,true)!=null)
        throw new Exception("Wrong match participant");
      var aborted=(Dictionary<string,object>)game;
      aborted["gameMode"]="KIWI";aborted["queueId"]=3270;
      aborted["endOfGameResult"]="Abort_TooFewPlayers";
      if(LiveClient.ReadGame(aborted,me,false).result!="aborted")
        throw new Exception("Cancelled game counted as a win");
      Program.Log("PASS local account and match history fixtures");
    }
    bool historyOpen,historyBusy,historyPending;
    volatile int historyRevision;
    string accountKey="";
    DateTime nextAccount=DateTime.MinValue,nextHistory=DateTime.MinValue;
    void ForgetPlayer(){
      historyRevision++;accountKey="";nextAccount=DateTime.MinValue;
      Send(new{type="identity",key="",name=""});
    }
    void HistoryMessage(string action){
      if(action=="close"){historyOpen=false;historyRevision++;return;}
      historyOpen=true;
      if(historyBusy){historyPending=true;return;}
      CheckHistory(true);
    }
    async void CheckHistory(bool force=false){
      if(Program.Test||closing||!historyOpen||historyBusy)return;
      if(InMatchPhase()&&!force){
        if(nextHistory!=DateTime.MinValue)nextHistory=DateTime.MinValue;
        return;
      }
      var now=DateTime.UtcNow;
      if(!options.lcu||!lcuConnected){
        if(accountKey!="")ForgetPlayer();
        if(force)Send(new{type="historyState",status="offline"});
        return;
      }
      if(!force&&now<nextAccount)return;
      historyBusy=true;nextAccount=now.AddSeconds(4);
      int rev=historyRevision;
      try{
        var file=await Task.Run(()=>LiveClient.ReadLockfile());
        var who=await Task.Run(()=>LiveClient.CurrentPlayer(file));
        if(closing||rev!=historyRevision)return;
        if(who==null){ForgetPlayer();return;}
        bool changed=accountKey!=who.Key;
        accountKey=who.Key;
        Send(new{type="identity",key=who.Key,name=who.Display});
        if(InMatchPhase()){
          Send(new{type="historyState",status="playing"});
          nextHistory=DateTime.MinValue;return;
        }
        if(!force&&!changed&&now<nextHistory)return;
        Send(new{type="historyState",status="loading"});
        nextHistory=now.AddMinutes(3);
        try{
          var games=await Task.Run(()=>LiveClient.ReadRecent(file,who,()=>closing||historyRevision!=rev));
          if(closing||rev!=historyRevision)return;
          var current=await Task.Run(()=>LiveClient.CurrentPlayer(file));
          if(closing||rev!=historyRevision)return;
          if(current==null||current.Key!=who.Key){ForgetPlayer();return;}
          Send(new{type="historyGames",key=who.Key,games=games});
        }catch{
          if(!closing&&rev==historyRevision){
            nextHistory=DateTime.UtcNow.AddSeconds(30);
            Send(new{type="historyState",status="unavailable"});
          }
        }
      }catch{
        if(!closing&&rev==historyRevision){ForgetPlayer();nextAccount=DateTime.UtcNow.AddSeconds(6);}
      }finally{
        historyBusy=false;
        if(historyPending&&!closing){historyPending=false;CheckHistory(true);}
      }
    }
  }
}

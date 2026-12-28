using System;
using System.Collections.Generic;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using Windows.Foundation;
using Windows.Networking.Sockets;
using Windows.Security.Cryptography.Certificates;
using Windows.Storage.Streams;

namespace AramVn {
  // Only the two League Client topics that drive the champion selection overlay.
  sealed class LeagueEvents:IDisposable {
    const string Session="/lol-champ-select/v1/session";
    const string Phase="/lol-gameflow/v1/gameflow-phase";
    readonly Action<LiveSnapshot> publish;
    readonly CancellationTokenSource stop=new CancellationTokenSource();
    readonly Func<LockfileInfo> connection;
    public LeagueEvents(Action<LiveSnapshot> publish,Func<LockfileInfo> connection){
      this.publish=publish;this.connection=connection;
    }
    public void Start(){Task.Run((Func<Task>)Run);}
    public void Dispose(){stop.Cancel();}

    internal static LiveSnapshot ParseEvent(string message){
      var packet=new JavaScriptSerializer().DeserializeObject(message) as object[];
      if(packet==null||packet.Length!=3||!object.Equals(packet[0],8))return null;
      var e=packet[2] as Dictionary<string,object>;
      object uri,data,kind;
      if(e==null||!e.TryGetValue("uri",out uri)||!e.TryGetValue("data",out data)||
        !e.TryGetValue("eventType",out kind))return null;
      var snap=new LiveSnapshot{LcuConnected=true,Source="lcu"};
      if(object.Equals(uri,Phase)){
        snap.Phase=data as string;
        return string.IsNullOrEmpty(snap.Phase)?null:snap;
      }
      if(!object.Equals(uri,Session)||object.Equals(kind,"Delete"))return null;
      var obj=data as Dictionary<string,object>;
      if(obj==null||!obj.ContainsKey("myTeam"))return null;
      LiveClient.ParseChampSelect(obj,snap);
      snap.Phase="ChampSelect";
      return snap;
    }
    static async Task Finish(IAsyncInfo op,CancellationToken token) {
      try{
        for(int i=0;i<120&&op.Status==AsyncStatus.Started;i++)
          await Task.Delay(15,token).ConfigureAwait(false);
        if(op.Status==AsyncStatus.Started)throw new TimeoutException();
        if(op.Status!=AsyncStatus.Completed)throw op.ErrorCode??new OperationCanceledException();
      }finally{if(op.Status==AsyncStatus.Started)op.Cancel();else op.Close();}
    }
    async Task Run(){
      var token=stop.Token;
      while(!token.IsCancellationRequested){
        try{
          var target=connection();
          if(target!=null)await Listen(target,token).ConfigureAwait(false);
        }catch(Exception ex){System.Diagnostics.Debug.WriteLine("League events: "+ex.GetType().Name);}
        if(token.IsCancellationRequested)return;
        try{await Task.Delay(1500,token).ConfigureAwait(false);}catch(OperationCanceledException){return;}
      }
    }
    async Task Listen(LockfileInfo target,CancellationToken token){
      var closed=new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
      using(var socket=new MessageWebSocket()){
        socket.Control.MessageType=SocketMessageType.Utf8;
        socket.Control.MaxMessageSize=1024*1024;
        // The client uses a local certificate. Keep exceptions confined to this loopback socket.
        socket.Control.IgnorableServerCertificateErrors.Add(ChainValidationResult.Untrusted);
        socket.Control.IgnorableServerCertificateErrors.Add(ChainValidationResult.InvalidName);
        socket.SetRequestHeader("Authorization","Basic "+Convert.ToBase64String(Encoding.ASCII.GetBytes("riot:"+target.Password)));
        socket.Closed+=(s,e)=>closed.TrySetResult(true);
        socket.MessageReceived+=(s,e)=>{
          if(token.IsCancellationRequested||closed.Task.IsCompleted)return;
          try{
            using(var reader=e.GetDataReader()){
              string text=reader.ReadString(reader.UnconsumedBufferLength);
              var update=ParseEvent(text);
              if(update!=null&&!token.IsCancellationRequested)publish(update);
            }
          }catch(Exception){closed.TrySetResult(true);}
        };
        await Finish(socket.ConnectAsync(new Uri("wss://127.0.0.1:"+target.Port+"/")),token);
        using(var writer=new DataWriter(socket.OutputStream)){
          foreach(var path in new[]{Session,Phase}){
            writer.WriteString("[5,\"OnJsonApiEvent"+path.Replace('/','_')+"\"]");
            await Finish(writer.StoreAsync(),token);
          }
          using(token.Register(()=>closed.TrySetResult(true)))await closed.Task.ConfigureAwait(false);
        }
      }
    }
  }
}

using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace AramVn {
  public class LockfileInfo {
    public string Dir;
    public int Port;
    public string Password;
  }

  public class LiveSnapshot {
    public bool LcuConnected;
    public bool LiveConnected;
    public string Source = "";
    public string Phase = "";
    public string GameMode = "";
    public double GameTime;
    public int? Gold;
    public bool Dead;
    public List<string> MyItems = new List<string>();
    public string Mine = "";
    public List<string> Team = new List<string>();
    public List<string> Bench = new List<string>();
    public List<object> Enemies = new List<object>();
    public List<object> Allies = new List<object>();
    public List<object> Inhibitors = new List<object>();
  }

  static partial class LiveClient {
    static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 8000000 };
    static readonly HashSet<int> ValidSpells = new HashSet<int> { 1, 3, 4, 6, 7, 11, 12, 13, 14, 21, 30, 31, 32, 39 };
    static readonly Regex SafeCode = new Regex("^[A-Za-z0-9]{1,32}$");

    public static string FindInstallDir() {
      var candidates = new List<string>();
      foreach (string drive in new[] { "C", "D", "E", "F", "G" }) {
        candidates.Add(drive + @":\Riot Games\League of Legends");
      }
      string yaml = @"C:\ProgramData\Riot Games\Metadata\league_of_legends.live\league_of_legends.live.product_settings.yaml";
      if (File.Exists(yaml)) {
        try {
          foreach (string line in File.ReadAllLines(yaml)) {
            string trimmed = line.Trim();
            if (trimmed.StartsWith("product_install_full_path:")) {
              string val = trimmed.Substring(26).Trim().Trim('"', '\'').Replace("/", "\\");
              if (val.Length > 2) candidates.Insert(0, val);
            }
          }
        } catch {}
      }
      foreach (string dir in candidates) {
        if (File.Exists(Path.Combine(dir, "lockfile"))) return dir;
      }
      foreach (string dir in candidates) {
        if (Directory.Exists(Path.Combine(dir, "Config"))) return dir;
      }
      return null;
    }

    public static LockfileInfo ReadLockfile() {
      string dir = FindInstallDir();
      if (dir == null) return null;
      string path = Path.Combine(dir, "lockfile");
      if (!File.Exists(path)) return null;
      try {
        using (var fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
        using (var reader = new StreamReader(fs, Encoding.UTF8)) {
          string raw = reader.ReadToEnd().Trim();
          string[] parts = raw.Split(':');
          int port;
          if (parts.Length < 5 || !int.TryParse(parts[2], out port) || port < 1 || port > 65535 || string.IsNullOrEmpty(parts[3])) {
            return null;
          }
          return new LockfileInfo { Dir = dir, Port = port, Password = parts[3] };
        }
      } catch {
        return null;
      }
    }

    static string RequestLocal(string url, string method, string basicAuth, string body, int timeoutMs) {
      var endpoint = new Uri(url);
      if (endpoint.Scheme != Uri.UriSchemeHttps || endpoint.Host != "127.0.0.1")
        throw new InvalidOperationException("Chỉ nhận kết nối LoL trên máy.");
      var req = (HttpWebRequest)WebRequest.Create(endpoint);
      req.Proxy = null;
      req.AllowAutoRedirect = false;
      req.Method = method;
      req.Timeout = timeoutMs;
      req.ReadWriteTimeout = timeoutMs;
      req.Accept = "application/json";
      req.ServerCertificateValidationCallback = delegate { return true; };
      if (!string.IsNullOrEmpty(basicAuth)) {
        string token = Convert.ToBase64String(Encoding.ASCII.GetBytes("riot:" + basicAuth));
        req.Headers["Authorization"] = "Basic " + token;
      }
      if (body != null) {
        byte[] bytes = Encoding.UTF8.GetBytes(body);
        req.ContentType = "application/json";
        req.ContentLength = bytes.Length;
        using (var s = req.GetRequestStream()) s.Write(bytes, 0, bytes.Length);
      }
      using (var resp = (HttpWebResponse)req.GetResponse())
      using (var sr = new StreamReader(resp.GetResponseStream(), Encoding.UTF8)) {
        return sr.ReadToEnd();
      }
    }

    public static LiveSnapshot Poll(bool includeLcu, bool inSelect=false, bool tryLive=true) {
      var snap = new LiveSnapshot();
      LockfileInfo lf = includeLcu ? ReadLockfile() : null;
      if (lf != null) {
        string baseUrl = "https://127.0.0.1:" + lf.Port;
        // During selection a single snapshot suffices. Re-check the phase if the session ended.
        if(inSelect){
          try{
            string body=RequestLocal(baseUrl+"/lol-champ-select/v1/session","GET",lf.Password,null,350);
            ParseChampSelectJson(body,snap);
            snap.LcuConnected=true;snap.Phase="ChampSelect";snap.Source="lcu";
            return snap;
          }catch{snap=new LiveSnapshot();}
        }
        try {
          string phaseRaw = RequestLocal(baseUrl + "/lol-gameflow/v1/gameflow-phase", "GET", lf.Password, null, 900);
          snap.LcuConnected = true;
          snap.Phase = (phaseRaw ?? "").Trim().Trim('"');
          if (snap.Phase == "ChampSelect") {
            string sessionRaw = RequestLocal(baseUrl + "/lol-champ-select/v1/session", "GET", lf.Password, null, 1100);
            ParseChampSelectJson(sessionRaw, snap);
            snap.Source = "lcu";
          }
        } catch {
          snap.LcuConnected = false;
        }
      }
      if ((!snap.LcuConnected && tryLive) || snap.Phase == "InProgress" || snap.Phase == "GameStart" || snap.Phase == "Reconnect") {
        try {
          string allRaw = RequestLocal("https://127.0.0.1:2999/liveclientdata/allgamedata", "GET", null, null, 900);
          ParseAllGameDataJson(allRaw, snap);
          snap.LiveConnected = true;
          snap.Phase = "InProgress";
          snap.Source = "live";
        } catch {
          snap.LiveConnected = false;
        }
      }
      return snap;
    }

    static int ToInt(object val) {
      if (val == null) return 0;
      try { return Convert.ToInt32(val); } catch { return 0; }
    }

    static double ToDouble(object val) {
      if (val == null) return 0;
      try { return Convert.ToDouble(val); } catch { return 0; }
    }

    public static void ParseChampSelectJson(string raw, LiveSnapshot snap) {
      var obj = Json.DeserializeObject(raw) as Dictionary<string, object>;
      if (obj == null) return;
      ParseChampSelect(obj,snap);
    }
    public static void ParseChampSelect(Dictionary<string,object> obj, LiveSnapshot snap) {
      int localCell = obj.ContainsKey("localPlayerCellId") ? ToInt(obj["localPlayerCellId"]) : -1;
      snap.Team.Clear();
      snap.Bench.Clear();
      if (obj.ContainsKey("myTeam") && obj["myTeam"] is IList) {
        foreach (object entry in (IList)obj["myTeam"]) {
          var row = entry as Dictionary<string, object>;
          if (row == null) continue;
          int cid = row.ContainsKey("championId") ? ToInt(row["championId"]) : 0;
          int intent = row.ContainsKey("championPickIntent") ? ToInt(row["championPickIntent"]) : 0;
          int pick = cid > 0 ? cid : intent;
          if (pick > 0) snap.Team.Add(pick.ToString());
          if (row.ContainsKey("cellId") && ToInt(row["cellId"]) == localCell && pick > 0) {
            snap.Mine = pick.ToString();
          }
        }
      }
      if (obj.ContainsKey("benchChampions") && obj["benchChampions"] is IList) {
        foreach (object entry in (IList)obj["benchChampions"]) {
          var row = entry as Dictionary<string, object>;
          if (row == null) continue;
          int cid = row.ContainsKey("championId") ? ToInt(row["championId"]) : 0;
          if (cid > 0) snap.Bench.Add(cid.ToString());
        }
      }
    }

    public static void ParseAllGameDataJson(string raw, LiveSnapshot snap) {
      var obj = Json.DeserializeObject(raw) as Dictionary<string, object>;
      if (obj == null) return;
      var gameData = obj.ContainsKey("gameData") ? obj["gameData"] as Dictionary<string, object> : null;
      if (gameData != null) {
        if (gameData.ContainsKey("gameTime")) snap.GameTime = ToDouble(gameData["gameTime"]);
        if (gameData.ContainsKey("gameMode") && gameData["gameMode"] != null) snap.GameMode = gameData["gameMode"].ToString();
      }
      var active = obj.ContainsKey("activePlayer") ? obj["activePlayer"] as Dictionary<string, object> : null;
      string activeRiotId = active != null && active.ContainsKey("riotId") && active["riotId"] != null ? active["riotId"].ToString() : "";
      string activeName = active != null && active.ContainsKey("summonerName") && active["summonerName"] != null ? active["summonerName"].ToString() : "";
      if(active!=null&&active.ContainsKey("currentGold")&&active["currentGold"]!=null){
        var gold=ToDouble(active["currentGold"]);
        if(gold>=0&&gold<1000000)snap.Gold=(int)Math.Floor(gold);
      }
      object me=null;
      string myTeam = "";
      var players = obj.ContainsKey("allPlayers") ? obj["allPlayers"] as IList : null;
      if (players != null) {
        foreach (object entry in players) {
          var p = entry as Dictionary<string, object>;
          if (p == null) continue;
          string riotId = p.ContainsKey("riotId") && p["riotId"] != null ? p["riotId"].ToString() : "";
          string sName = p.ContainsKey("summonerName") && p["summonerName"] != null ? p["summonerName"].ToString() : "";
          bool isMe = (!string.IsNullOrEmpty(activeRiotId) && riotId == activeRiotId) ||
                      (!string.IsNullOrEmpty(activeName) && sName == activeName);
          if (isMe) {
            me=p;
            snap.Dead=p.ContainsKey("isDead")&&true.Equals(p["isDead"]);
            myTeam = p.ContainsKey("team") && p["team"] != null ? p["team"].ToString() : "";
            string champ = p.ContainsKey("rawChampionName") && p["rawChampionName"] != null ? p["rawChampionName"].ToString() : "";
            if (string.IsNullOrEmpty(champ) && p.ContainsKey("championName") && p["championName"] != null) champ = p["championName"].ToString();
            snap.Mine = champ;
          }
        }
        snap.Allies.Clear();
        snap.Enemies.Clear();
        foreach (object entry in players) {
          var p = entry as Dictionary<string, object>;
          if (p == null) continue;
          string team = p.ContainsKey("team") && p["team"] != null ? p["team"].ToString() : "";
          string rawChamp = p.ContainsKey("rawChampionName") && p["rawChampionName"] != null ? p["rawChampionName"].ToString() : "";
          string name = p.ContainsKey("championName") && p["championName"] != null ? p["championName"].ToString() : "";
          var items = new List<string>();
          if (p.ContainsKey("items") && p["items"] is IList) {
            foreach (object it in (IList)p["items"]) {
              var idict = it as Dictionary<string, object>;
              if (idict != null && idict.ContainsKey("itemID")) {
                int iid = ToInt(idict["itemID"]);
                if (iid > 0) items.Add(iid.ToString());
              }
            }
          }
          if(object.ReferenceEquals(me,p))snap.MyItems=items;
          var row = new { raw = rawChamp, code = name, items = items };
          if (!string.IsNullOrEmpty(myTeam) && team == myTeam) snap.Allies.Add(row);
          else if (!string.IsNullOrEmpty(myTeam)) snap.Enemies.Add(row);
        }
      }
      snap.Inhibitors.Clear();
      var eventsWrap = obj.ContainsKey("events") ? obj["events"] as Dictionary<string, object> : null;
      var evList = eventsWrap != null && eventsWrap.ContainsKey("Events") ? eventsWrap["Events"] as IList : null;
      if (evList != null) {
        var states = new Dictionary<string, double>();
        foreach (object entry in evList) {
          var ev = entry as Dictionary<string, object>;
          if (ev == null || !ev.ContainsKey("EventName")) continue;
          string evName = ev["EventName"] != null ? ev["EventName"].ToString() : "";
          double t = ev.ContainsKey("EventTime") ? ToDouble(ev["EventTime"]) : 0;
          if (evName == "InhibKilled" && ev.ContainsKey("InhibKilled") && ev["InhibKilled"] != null) {
            states[ev["InhibKilled"].ToString()] = t;
          } else if (evName == "InhibRespawned" && ev.ContainsKey("InhibRespawned") && ev["InhibRespawned"] != null) {
            states.Remove(ev["InhibRespawned"].ToString());
          }
        }
        foreach (var kv in states) {
          double respawnAt = kv.Value + 300.0;
          double rem = respawnAt - snap.GameTime;
          if (rem > 0) {
            bool isT1 = kv.Key.IndexOf("_T1_", StringComparison.OrdinalIgnoreCase) >= 0;
            bool isAlly = (myTeam == "ORDER" && isT1) || (myTeam == "CHAOS" && !isT1);
            snap.Inhibitors.Add(new { key = kv.Key, team = isAlly ? "ally" : "enemy", respawnAt = respawnAt, remaining = rem });
          }
        }
      }
    }

    public static bool ApplySpells(int spell1, int spell2, out string message) {
      if (!ValidSpells.Contains(spell1) || !ValidSpells.Contains(spell2) || spell1 == spell2) {
        message = "Phép bổ trợ không hợp lệ.";
        return false;
      }
      var lf = ReadLockfile();
      if (lf == null) {
        message = "Chưa phát hiện League Client.";
        return false;
      }
      try {
        string body = Json.Serialize(new { spell1Id = spell1, spell2Id = spell2 });
        RequestLocal("https://127.0.0.1:" + lf.Port + "/lol-champ-select/v1/session/my-selection", "PATCH", lf.Password, body, 1500);
        message = "Đã đặt phép bổ trợ trong sảnh chọn tướng.";
        return true;
      } catch (Exception ex) {
        Program.Log("ApplySpells: " + ex.Message);
        message = "Không thể đặt phép (hãy đảm bảo đang ở sảnh chọn tướng).";
        return false;
      }
    }

    public static bool SwapBench(int championId, out string message) {
      if (championId < 1 || championId > 99999) {
        message = "Mã tướng không hợp lệ.";
        return false;
      }
      var lf = ReadLockfile();
      if (lf == null) {
        message = "Chưa phát hiện League Client.";
        return false;
      }
      try {
        RequestLocal("https://127.0.0.1:" + lf.Port + "/lol-champ-select/v1/session/bench/swap/" + championId, "POST", lf.Password, "", 1500);
        message = "Đã gửi yêu cầu đổi tướng.";
        return true;
      } catch (Exception ex) {
        Program.Log("SwapBench: " + ex.Message);
        message = "Không đổi được tướng (kiểm tra thời gian chọn tướng).";
        return false;
      }
    }

    public static bool ExportItemSet(string payloadJson, out string message) {
      string installDir = FindInstallDir();
      if (installDir == null) {
        message = "Chưa tìm thấy thư mục cài đặt League of Legends.";
        return false;
      }
      try {
        var payload = Json.DeserializeObject(payloadJson) as Dictionary<string, object>;
        if (payload == null || !payload.ContainsKey("code") || !payload.ContainsKey("blocks")) {
          message = "Dữ liệu Item Set không hợp lệ.";
          return false;
        }
        string code = payload["code"].ToString();
        if (!SafeCode.IsMatch(code)) {
          message = "Mã tướng không hợp lệ.";
          return false;
        }
        string title = payload.ContainsKey("title") && payload["title"] != null ? payload["title"].ToString() : ("ARAM Mayhem VN · " + code);
        var setObj = new {
          title = title,
          associatedMaps = new[] { 12 },
          associatedChampions = new int[0],
          map = "HA",
          mode = "ANY",
          type = "custom",
          sortrank = 0,
          priority = true,
          blocks = payload["blocks"]
        };
        string champsRoot = Path.GetFullPath(Path.Combine(installDir, "Config", "Champions"));
        string targetDir = Path.GetFullPath(Path.Combine(champsRoot, code, "Recommended"));
        if (!targetDir.StartsWith(champsRoot + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) {
          message = "Đường dẫn Item Set không an toàn.";
          return false;
        }
        Directory.CreateDirectory(targetDir);
        string outFile = Path.Combine(targetDir, "ARAM-Mayhem-VN.json");
        File.WriteAllText(outFile, Json.Serialize(setObj), Encoding.UTF8);
        message = "Đã xuất Item Set cho " + code + " vào cửa hàng LoL.";
        return true;
      } catch (Exception ex) {
        Program.Log("ExportItemSet: " + ex.Message);
        message = "Không ghi được tệp Item Set.";
        return false;
      }
    }
  }
}

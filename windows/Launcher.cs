using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Diagnostics;
using System.Windows.Forms;
using System.Linq;
using System.Threading;

class Launcher {
    static bool Valid(string folder){
        return File.Exists(Path.Combine(folder,"bin","Mayhem.exe")) &&
               File.Exists(Path.Combine(folder,"bin","app","data.js"));
    }
    [STAThread] static int Main(string[] args) {
        try {
            string root=AppDomain.CurrentDomain.BaseDirectory;
            bool test=args.Contains("--self-test");
            var bundle=Assembly.GetExecutingAssembly().GetManifestResourceStream("Payload");
            if(bundle!=null) {
                var version=Assembly.GetExecutingAssembly().GetName().Version.ToString(3);
                root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                  "ARAMMayhemVN",test?"SetupTest":"App",version);
                if(!Valid(root)) {
                    if(Directory.Exists(root))throw new Exception("Thư mục ứng dụng không đầy đủ. Hãy dùng bản ZIP mới.");
                    string temp=root+".extract-"+Guid.NewGuid().ToString("N");
                    Directory.CreateDirectory(temp);
                    using(var zip=new ZipArchive(bundle,ZipArchiveMode.Read))zip.ExtractToDirectory(temp);
                    if(!Valid(temp))throw new Exception("Gói cài đặt chưa đủ tệp.");
                    Directory.Move(temp,root);
                }
                bundle.Dispose();
            }
            // Current and previous versions live in separate folders. Only a complete install can be picked up.
            string selected=root;
            string marker=Path.Combine(root,"active.txt");
            Version current=Assembly.GetExecutingAssembly().GetName().Version, found;
            if(File.Exists(marker)&&Version.TryParse(File.ReadAllText(marker).Trim(),out found)&&found>current){
                string update=Path.Combine(root,"versions",found.ToString());
                if(Valid(update))selected=update;
            }
            if(!Valid(selected))throw new Exception("Hãy giải nén toàn bộ tệp ZIP trước khi chạy.");
            string bin=Path.Combine(selected,"bin");
            var arguments=test?(args.Contains("--client")?"--self-test --client":"--self-test"):"";
            var start=new ProcessStartInfo(Path.Combine(bin,"Mayhem.exe"),arguments);
            start.UseShellExecute=false;
            start.WorkingDirectory=bin;
            start.EnvironmentVariables["ARAM_PORTABLE"]=root;
            using(var app=Process.Start(start)){
                if(test){app.WaitForExit();return app.ExitCode;}
            }
            return 0;
        }catch(Exception ex){
            if(!args.Contains("--self-test"))MessageBox.Show(ex.Message,"ARAM Mayhem VN");
            return 1;
        }
    }
}

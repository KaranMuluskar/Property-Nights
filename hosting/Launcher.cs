using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using System.Web.Script.Serialization;

internal sealed class Launcher : Form
{
    private readonly JavaScriptSerializer json = new JavaScriptSerializer();
    private readonly ComboBox map = Selector("Thane", "London");
    private readonly ComboBox seats = Selector("2", "3", "4", "5", "6", "7", "8", "9", "10");
    private readonly ComboBox money = Selector("12", "15");
    private readonly ComboBox ending = Selector("Host ends match", "Round limit", "Every deed bought");
    private readonly ComboBox finalRound = Selector("6", "9", "12", "15", "18", "24");
    private readonly ComboBox debt = Selector("−2M", "−3M", "−4M", "−5M");
    private readonly ComboBox incomeTax = Selector("0K", "500K", "1M", "2M", "3M", "5M");
    private readonly ComboBox superTax = Selector("0K", "500K", "1M", "2M", "3M", "5M");
    private static readonly int[] Taxes = { 0, 500000, 1000000, 2000000, 3000000, 5000000 };
    private readonly ComboBox accounts = Selector();
    private readonly ComboBox resume = Selector();
    private readonly ComboBox boardSize = Selector("Automatic", "Classic · 40 spaces", "Extended · 52 spaces");
    private readonly List<SavedMatch> savedMatches = new List<SavedMatch>();
    private readonly TextBox invite = new TextBox { ReadOnly = true, Dock = DockStyle.Fill };
    private readonly TextBox room = new TextBox { ReadOnly = true, Dock = DockStyle.Fill };
    private readonly ListBox players = new ListBox { Height = 85, Dock = DockStyle.Fill };
    private readonly Label status = new Label { AutoSize = true, MaximumSize = new Size(550, 0) };
    private readonly Label board = new Label { AutoSize = true };
    private readonly Label connection = new Label { Text = "Server offline · HTTPS tunnel offline", AutoSize = true };
    private readonly Label match = new Label { AutoSize = true, MaximumSize = new Size(550, 0) };
    private readonly Label participantCount = new Label { AutoSize = true };
    private readonly Button hostPlay = Button("Host & Play");
    private readonly Button hostOnly = Button("Host Only");
    private readonly Button start = Button("Start Match");
    private readonly Button finish = Button("End Match");
    private readonly Button open = Button("Open Game");
    private readonly Button stop = Button("Stop Hosting");
    private readonly Button save = Button("Save Match");
    private readonly Button copyLink = Button("Copy Invite Link");
    private readonly Button copyCode = Button("Copy Room Code");
    private static readonly string[] EndingRules = {"host", "rounds", "sellout"};
    private Process worker;

    [STAThread]
    private static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Launcher());
    }

    private Launcher()
    {
        Text = "Property Nights";
        MinimumSize = new Size(620, 650);
        Size = new Size(675, Math.Min(900, Screen.PrimaryScreen.WorkingArea.Height));
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(43, 28, 33);
        ForeColor = Color.FromArgb(249, 230, 195);
        Font = new Font("Segoe UI", 10);
        finalRound.SelectedIndex = 2;
        incomeTax.SelectedIndex = 3;
        superTax.SelectedIndex = 2;
        RestoreSettings();
        UpdateBoard();
        seats.SelectedIndexChanged += (sender, e) => UpdateBoard();
        boardSize.SelectedIndexChanged += (sender, e) => UpdateBoard();
        accounts.SelectedIndexChanged += (sender, e) => RefreshSavedMatches();
        ending.SelectedIndexChanged += (sender, e) => finalRound.Enabled = ending.SelectedIndex == 1;
        finalRound.Enabled = ending.SelectedIndex == 1;
        var grid = new TableLayoutPanel { Dock = DockStyle.Fill, AutoScroll = true, Padding = new Padding(26), ColumnCount = 2 };
        grid.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 195));
        grid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        var title = new Label { Text = "PROPERTY NIGHTS", AutoSize = true, Font = new Font("Georgia", 25, FontStyle.Bold), Margin = new Padding(0, 0, 0, 16) };
        Wide(grid, title);
        Row(grid, "Map", map);
        Row(grid, "Players", seats);
        Row(grid, "Board size", boardSize);
        Wide(grid, board);
        Row(grid, "Starting funds (millions)", money);
        Row(grid, "Negative balance limit", debt);
        Row(grid, "Income Tax", incomeTax);
        Row(grid, "Super Tax", superTax);
        Row(grid, "Match ending", ending);
        Row(grid, "Final table round", finalRound);
        Row(grid, "Google host profile", accounts);
        Row(grid, "Resume Saved Match", resume);
        Wide(grid, new Label { Text = "Host & Play uses one seat with the selected Google profile. Host Only leaves all player seats open.", UseMnemonic = false, AutoSize = true, MaximumSize = new Size(550, 0) });
        Wide(grid, Actions(hostPlay, hostOnly));
        Wide(grid, connection);
        Wide(grid, status);
        Wide(grid, match);
        Row(grid, "Public HTTPS invite", invite);
        Row(grid, "Room code", room);
        Wide(grid, Actions(copyLink, copyCode, open));
        Wide(grid, Actions(start, finish, save, stop));
        Wide(grid, participantCount);
        Row(grid, "Participants", players);
        Controls.Add(grid);
        hostPlay.Click += (sender, e) => Host(false);
        hostOnly.Click += (sender, e) => Host(true);
        start.Click += (sender, e) => Send(new { action = "start" });
        finish.Click += (sender, e) => {
            if (MessageBox.Show(this, "End this match and calculate the final results?", "End Property Nights match", MessageBoxButtons.YesNo) == DialogResult.Yes)
                Send(new { action = "finish" });
        };
        stop.Click += (sender, e) => Send(new { action = "stop" });
        save.Click += (sender, e) => Send(new { action = "save" });
        open.Click += (sender, e) => OpenInvite();
        copyLink.Click += (sender, e) => Copy(invite.Text, "Invite link copied.");
        copyCode.Click += (sender, e) => Copy(room.Text, "Room code copied.");
        var tips = new ToolTip();
        tips.SetToolTip(start, "At least two players must be seated and ready.");
        FormClosing += (sender, e) => { StoreSettings(); if (worker != null && !worker.HasExited) worker.StandardInput.Close(); };
        SetHosting(false);
        RefreshSavedMatches();
        Shown += (sender, e) => StartWorker();
    }

    private void UpdateBoard()
    {
        board.Text = boardSize.SelectedIndex == 0 ? "Automatic board: " + (SelectedBoardSize() == 40 ? "Classic · 40 spaces" : "Extended · 52 spaces") : "";
    }
    private int SelectedBoardSize()
    {
        return boardSize.SelectedIndex == 1 || (boardSize.SelectedIndex == 0 && seats.SelectedIndex <= 3) ? 40 : 52;
    }
    private ComboBox[] Settings()
    {
        return new[] {map, seats, money, debt, incomeTax, superTax, ending, finalRound, boardSize};
    }
    private static string SettingsPath()
    {
        var dataDirectory = Environment.GetEnvironmentVariable("PROPERTY_NIGHTS_DATA_DIRECTORY");
        if (!String.IsNullOrWhiteSpace(dataDirectory)) return Path.Combine(dataDirectory, "launcher-settings.json");
        return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Property Nights", "launcher-settings.json");
    }
    private void RestoreSettings()
    {
        try
        {
            if (!File.Exists(SettingsPath())) return;
            var choices = json.Deserialize<int[]>(File.ReadAllText(SettingsPath()));
            var controls = Settings();
            for (int i = 0; i < Math.Min(choices.Length, controls.Length); i++)
                if (choices[i] >= 0 && choices[i] < controls[i].Items.Count) controls[i].SelectedIndex = choices[i];
        }
        catch (Exception)
        { status.Text = "Saved launcher settings could not be read."; }
    }
    private void StoreSettings()
    {
        try
        {
            var path = SettingsPath();
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            var next = path + ".new";
            File.WriteAllText(next, json.Serialize(Array.ConvertAll(Settings(), box => box.SelectedIndex)));
            if (File.Exists(path)) File.Replace(next, path, null); else File.Move(next, path);
        }
        catch (Exception)
        { status.Text = "Launcher settings could not be saved."; }
    }
    private static ComboBox Selector(params string[] options)
    {
        var box = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Dock = DockStyle.Fill };
        box.Items.AddRange(options);
        if (options.Length > 0) box.SelectedIndex = 0;
        return box;
    }
    private static Button Button(string label)
    {
        return new Button { Text = label, UseMnemonic = false, AutoSize = true, Height = 36, BackColor = Color.FromArgb(229, 197, 139), ForeColor = Color.FromArgb(42, 29, 27), FlatStyle = FlatStyle.Flat };
    }
    private static FlowLayoutPanel Actions(params Button[] buttons)
    {
        var flow = new FlowLayoutPanel { Dock = DockStyle.Fill, AutoSize = true };
        flow.Controls.AddRange(buttons);
        return flow;
    }
    private static void Wide(TableLayoutPanel grid, Control control)
    {
        var row = grid.RowCount++;
        grid.Controls.Add(control, 0, row);
        grid.SetColumnSpan(control, 2);
    }
    private static void Row(TableLayoutPanel grid, string label, Control control)
    {
        var row = grid.RowCount++;
        grid.Controls.Add(new Label { Text = label, AutoSize = true, Padding = new Padding(0, 7, 0, 0) }, 0, row);
        grid.Controls.Add(control, 1, row);
        control.Anchor = AnchorStyles.Left | AnchorStyles.Right;
    }
    private void StartWorker()
    {
        var root = AppDomain.CurrentDomain.BaseDirectory;
        var bundled = Path.Combine(root, "hosting", "bin", "node.exe");
        try
        {
            worker = new Process {
                StartInfo = new ProcessStartInfo(File.Exists(bundled) ? bundled : "node.exe", "hosting/host.mjs") {
                    WorkingDirectory = root, UseShellExecute = false, CreateNoWindow = true,
                    RedirectStandardOutput = true, RedirectStandardInput = true
                },
                EnableRaisingEvents = true
            };
            worker.OutputDataReceived += (sender, args) => {
                if (args.Data != null && !IsDisposed) BeginInvoke((MethodInvoker)(() => Receive(args.Data)));
            };
            worker.Exited += (sender, args) => {
                if (!IsDisposed) BeginInvoke((MethodInvoker)(() => {
                    SetHosting(false); connection.Text = "Server offline · HTTPS tunnel offline"; status.Text = "Hosting worker stopped.";
                }));
            };
            worker.Start();
            worker.BeginOutputReadLine();
        }
        catch { status.Text = "Could not start Node. Rebuild the launcher with its bundled runtime."; }
    }
    private void Host(bool only)
    {
        StoreSettings();
        hostPlay.Enabled = hostOnly.Enabled = false;
        status.Text = "Starting hosting…";
        var owner = accounts.SelectedItem as Account;
        var saved = resume.SelectedItem as SavedMatch;
        Send(new { action = "host", settings = new {
            theme = map.Text.ToLowerInvariant(), capacity = int.Parse(seats.Text), size = SelectedBoardSize(), starting = int.Parse(money.Text),
            debtLimit = (debt.SelectedIndex + 2) * 1000000, ending = EndingRules[ending.SelectedIndex], finalRound = int.Parse(finalRound.Text),
            incomeTax = Taxes[incomeTax.SelectedIndex], superTax = Taxes[superTax.SelectedIndex],
            owner = owner == null ? "" : owner.Id, room = saved == null ? "" : saved.Id, hostOnly = only
        }});
    }
    private void Send(object command)
    {
        if (worker == null || worker.HasExited)
        {
            SetHosting(false);
            status.Text = "The hosting worker is unavailable.";
            return;
        }
        try {
            worker.StandardInput.WriteLine(json.Serialize(command));
            worker.StandardInput.Flush();
        } catch (IOException) {
            SetHosting(false);
            status.Text = "The hosting worker disconnected.";
        }
    }
    private void Receive(string line)
    {
        var data = json.Deserialize<Dictionary<string, object>>(line);
        if (data.ContainsKey("clear"))
        {
            invite.Clear(); room.Clear(); players.Items.Clear(); match.Text = ""; participantCount.Text = ""; SetHosting(false);
        }
        if (data.ContainsKey("connection")) connection.Text = Convert.ToString(data["connection"]);
        if (data.ContainsKey("match")) match.Text = Convert.ToString(data["match"]);
        if (data.ContainsKey("participantCount")) participantCount.Text = Convert.ToString(data["participantCount"]);
        if (data.ContainsKey("status")) status.Text = Convert.ToString(data["status"]);
        if (data.ContainsKey("error")) status.Text = Convert.ToString(data["error"]);
        if (data.ContainsKey("owners"))
        {
            var selected = accounts.SelectedItem as Account;
            var preferred = data.ContainsKey("owner") ? Convert.ToString(data["owner"]) : selected == null ? null : selected.Id;
            var saved = resume.SelectedItem as SavedMatch;
            accounts.Items.Clear();
            foreach (Dictionary<string, object> owner in (IEnumerable)data["owners"])
                accounts.Items.Add(new Account((string)owner["id"], (string)owner["name"]));
            for (var i = 0; i < accounts.Items.Count; i++)
                if (((Account)accounts.Items[i]).Id == preferred) {accounts.SelectedIndex = i;break;}
            if (accounts.SelectedIndex < 0 && accounts.Items.Count > 0) accounts.SelectedIndex = 0;
            RefreshSavedMatches(saved == null ? null : saved.Id);
        }
        if (data.ContainsKey("saves"))
        {
            var saved = resume.SelectedItem as SavedMatch;
            savedMatches.Clear();
            foreach (Dictionary<string, object> entry in (IEnumerable)data["saves"])
                savedMatches.Add(new SavedMatch((string)entry["id"], (string)entry["host"], (string)entry["theme"], (string)entry["status"]));
            RefreshSavedMatches(saved == null ? null : saved.Id);
        }
        if (data.ContainsKey("invite"))
        {
            invite.Text = (string)data["invite"]; room.Text = (string)data["room"]; SetHosting(true);
            if (Convert.ToBoolean(data["play"])) OpenInvite();
        }
        if (data.ContainsKey("players"))
        {
            players.Items.Clear();
            foreach (var player in (IEnumerable)data["players"]) players.Items.Add(player);
            start.Enabled = room.Text.Length > 0 && data.ContainsKey("canStart") && Convert.ToBoolean(data["canStart"]);
            finish.Enabled = room.Text.Length > 0 && data.ContainsKey("playing") && Convert.ToBoolean(data["playing"]);
        }
    }
    private void OpenInvite()
    {
        if (invite.Text.Length == 0) return;
        try { Process.Start(invite.Text); }
        catch (System.ComponentModel.Win32Exception) { status.Text = "Could not open your browser. Copy the invite link to open it yourself."; }
    }
    private void Copy(string text, string confirmation)
    {
        if (String.IsNullOrWhiteSpace(text)) return;
        try { Clipboard.SetText(text); status.Text = confirmation; }
        catch (System.Runtime.InteropServices.ExternalException) { status.Text = "Clipboard is busy. Try again or select and copy the text."; }
    }
    private void SetHosting(bool hosting)
    {
        hostPlay.Enabled = hostOnly.Enabled = !hosting;
        accounts.Enabled = resume.Enabled = !hosting;
        save.Enabled = stop.Enabled = open.Enabled = copyCode.Enabled = copyLink.Enabled = hosting;
        start.Enabled = finish.Enabled = false;
    }
    private void RefreshSavedMatches(string preferred = null)
    {
        var selected = accounts.SelectedItem as Account;
        resume.Items.Clear();
        resume.Items.Add("New Match");
        if (selected != null)
            foreach (var save in savedMatches)
                if (save.Host == selected.Id) resume.Items.Add(save);
        resume.SelectedIndex = 0;
        for (var i = 1; i < resume.Items.Count; i++)
            if (((SavedMatch)resume.Items[i]).Id == preferred) { resume.SelectedIndex = i; break; }
    }
    private sealed class SavedMatch
    {
        public readonly string Id;
        public readonly string Host;
        private readonly string theme, status;
        public SavedMatch(string id, string host, string theme, string status)
        { Id = id; Host = host; this.theme = theme; this.status = status; }
        public override string ToString() { return Id + " · " + theme + " · " + status; }
    }
    private sealed class Account
    {
        public readonly string Id;
        private readonly string name;
        public Account(string id, string name) { Id = id; this.name = name; }
        public override string ToString() { return name; }
    }
}

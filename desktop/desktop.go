package desktop

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"log/slog"
	"os"
	"path/filepath"
	"slices"
	"sync"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"

	"github.com/sahaniindrajit/voocl/internal/engine"
	"github.com/sahaniindrajit/voocl/internal/localmodel"
	"github.com/sahaniindrajit/voocl/internal/logging"
	"github.com/sahaniindrajit/voocl/internal/session"
	"github.com/sahaniindrajit/voocl/internal/settings"
	"github.com/sahaniindrajit/voocl/internal/telemetry"
	"github.com/sahaniindrajit/voocl/internal/update"
	"github.com/sahaniindrajit/voocl/services"
)

// DevVersion is the version of builds that aren't releases.
const DevVersion = "dev"

// BackgroundArg starts Voocl without opening its window. It's used when the
// system starts Voocl.
const BackgroundArg = "--background"

const (
	appName = "Voocl"
	appID   = "io.github.sahaniindrajit.voocl"
)

// eventUpdate tells the window that a new version is ready to install.
const eventUpdate = "update:ready"

// Options configures the app.
type Options struct {
	// Assets is the built frontend.
	Assets fs.FS
	// Version is DevVersion unless this is a release.
	Version string
	// PingURL is where installs are counted (docs/SPEC.md §16). Nothing is
	// sent if it's empty.
	PingURL string
	// Args are the command line arguments.
	Args []string
}

type desktop struct {
	// started is closed by markStarted, when the app can open windows.
	started     chan struct{}
	markStarted func()

	opts   Options
	log    *slog.Logger
	app    *application.App
	engine *engine.Engine
	tray   *tray
	// environment is what Voocl was started with, for other programs.
	environment []string
	// updates is nil if this copy doesn't update itself.
	updates *update.Updater

	mu        sync.Mutex
	window    *application.WebviewWindow // nil while closed
	autostart *bool                      // what was last set, nil if nothing was

	// finish logs how Voocl stopped and closes the log, once. It returns
	// the error of closing the log.
	finish func(error) error
	// stopErr is the engine's error, kept for finish when app.Run doesn't
	// return.
	stopErr error
}

// folders are where Voocl keeps its files.
type folders struct {
	config string // settings and database
	local  string // logs, webview data and models
}

func findFolders() (folders, error) {
	config, err := os.UserConfigDir()
	if err != nil {
		return folders{}, fmt.Errorf("find config folder: %w", err)
	}
	local, err := localFolder()
	if err != nil {
		return folders{}, fmt.Errorf("find local data folder: %w", err)
	}
	return folders{filepath.Join(config, appName), filepath.Join(local, appName)}, nil
}

// Run starts Voocl and returns when the user quits.
func Run(opts Options) error {
	dirs, err := findFolders()
	if err != nil {
		return err
	}
	d := &desktop{opts: opts, environment: os.Environ(), started: make(chan struct{})}
	d.markStarted = sync.OnceFunc(func() { close(d.started) })
	noSandbox := prepareWebView()
	// This has to come first: if Voocl is running already, it tells that
	// instance to open its window and ends this process. While an update is
	// installed, it starts the new version and ends this process as well.
	_ = startOutside(func() error { // without the open files Voocl would only stay mounted longer
		d.app = application.New(d.appOptions(dirs))
		return nil
	})

	log, closeLog, err := logging.New(filepath.Join(dirs.local, "logs"), slog.LevelInfo)
	if err != nil {
		return err
	}
	d.log = log
	d.finish = onceValue(func(err error) error {
		if err != nil {
			log.Error("stopped", "error", err)
		} else {
			log.Info("stopped")
		}
		return closeLog()
	})
	log.Info("starting", "version", opts.Version)
	if noSandbox != nil {
		log.Warn("the window runs without a sandbox", "reason", noSandbox)
	}
	err = d.run(dirs)
	return errors.Join(err, d.finish(err))
}

// onceValue returns a function that calls f the first time and afterwards
// returns that result.
func onceValue(f func(error) error) func(error) error {
	var once sync.Once
	var result error
	return func(err error) error {
		once.Do(func() { result = f(err) })
		return result
	}
}

func (d *desktop) appOptions(dirs folders) application.Options {
	return application.Options{
		Name:        appName,
		Description: "Voice dictation for every app",
		Assets:      application.AssetOptions{Handler: application.AssetFileServerFS(d.opts.Assets)},
		SingleInstance: &application.SingleInstanceOptions{
			UniqueID:               appID,
			OnSecondInstanceLaunch: func(application.SecondInstanceData) { go d.openWindow() },
		},
		Windows: application.WindowsOptions{
			DisableQuitOnLastWindowClosed: true,
			WebviewUserDataPath:           filepath.Join(dirs.local, "webview"),
			AdditionalBrowserArgs:         testBrowserArgs(),
		},
		Linux: application.LinuxOptions{DisableQuitOnLastWindowClosed: true, ApplicationID: appID},
		// Only in the menu bar, not in the Dock.
		Mac: application.MacOptions{ActivationPolicy: application.ActivationPolicyAccessory},
		// AppKit ends the process here, so on macOS app.Run never returns.
		PostShutdown: func() { _ = d.finish(d.stopErr) }, // a log that fails to close has nowhere to say so
	}
}

func (d *desktop) run(dirs folders) error {
	ctx, stop := context.WithCancel(context.Background())
	defer stop()
	var err error
	d.engine, err = engine.New(ctx, engine.Options{
		ConfigDir: dirs.config, IconDir: filepath.Join(dirs.local, "icons"), ModelDir: filepath.Join(dirs.local, "models"), OnEvent: d.onEvent, Logger: d.log,
		OpenAIURL: testURL("VOOCL_OPENAI_URL"), AnthropicURL: testURL("VOOCL_ANTHROPIC_URL"),
	})
	if err != nil {
		return err
	}
	d.registerServices()
	d.tray = newTray(d)
	d.startUpdates(ctx)
	d.startPings(ctx, dirs)

	stopped := make(chan error, 1)
	go func() { stopped <- d.engine.Run(ctx) }()
	d.applyAutostart()
	// Waiting here makes sure a restored clipboard and saved history aren't
	// cut short: after OnShutdown the process may end.
	d.app.OnShutdown(func() {
		stop()
		d.stopErr = <-stopped
		stopped <- d.stopErr
	})
	d.app.Event.OnApplicationEvent(events.Common.ApplicationStarted, func(*application.ApplicationEvent) { d.markStarted() })
	if !slices.Contains(d.opts.Args, BackgroundArg) || !d.engine.Settings().OnboardingDone {
		go d.openWindow()
	}
	d.freeMemorySoon()
	err = d.app.Run()
	stop()
	return errors.Join(err, <-stopped)
}

func (d *desktop) registerServices() {
	base := services.NewBase(d.engine, d.log)
	d.app.RegisterService(application.NewService(&services.Settings{Base: base}))
	d.app.RegisterService(application.NewService(&services.Model{Base: base}))
	d.app.RegisterService(application.NewService(&services.History{Base: base}))
	d.app.RegisterService(application.NewService(&services.Vocabulary{Base: base}))
	d.app.RegisterService(application.NewService(&services.Usage{Base: base}))
	d.app.RegisterService(application.NewService(&services.Apps{Base: base}))
	d.app.RegisterService(application.NewService(services.NewAbout(base, d.opts.Version, d.countsInstalls(), d, d)))
}

//nolint:gochecknoinits // Wails requires it: the binding generator looks for these calls.
func init() {
	application.RegisterEvent[session.State](string(engine.EventSession))
	application.RegisterEvent[application.Void](string(engine.EventHistory))
	application.RegisterEvent[application.Void](string(engine.EventSettings))
	application.RegisterEvent[services.ModelStatus](string(engine.EventModel))
	application.RegisterEvent[string](eventUpdate)
	application.RegisterEvent[string](string(engine.EventShortcutHeld))
}

// onEvent passes changes on to the window and the tray. The engine must not
// wait for them, so they run in the background.
func (d *desktop) onEvent(ev engine.Event) {
	name := string(ev.Kind)
	switch ev.Kind {
	case engine.EventSession:
		d.app.Event.Emit(name, ev.State)
		if d.tray != nil {
			d.tray.setState(ev.State)
		}
	case engine.EventModel:
		d.app.Event.Emit(name, services.ModelStatusOf(ev.Model))
		if ev.Model.State != localmodel.StateDownloading {
			d.app.Event.Emit(string(engine.EventSettings))
		}
	case engine.EventShortcutHeld:
		d.app.Event.Emit(name, ev.Held)
	case engine.EventSettings:
		d.app.Event.Emit(name)
		go func() {
			d.applyAutostart()
			if d.tray != nil {
				d.tray.changed()
			}
		}()
	default:
		d.app.Event.Emit(name)
	}
}

// countsInstalls reports whether this is a build that counts installs.
func (d *desktop) countsInstalls() bool {
	return d.opts.PingURL != "" && d.opts.Version != DevVersion
}

// startPings counts this install once a day until ctx is canceled. First-run
// setup tells the user about it, so nothing is sent before that's done.
func (d *desktop) startPings(ctx context.Context, dirs folders) {
	if !d.countsInstalls() {
		return
	}
	pinger := telemetry.New(telemetry.Options{
		URL: d.opts.PingURL, Dir: dirs.config, Version: d.opts.Version, Logger: d.log,
		Allowed: func() bool {
			s := d.engine.Settings()
			return s.Telemetry && s.OnboardingDone
		},
	})
	go pinger.Run(ctx)
}

// applyAutostart registers Voocl to start with the system, or not. Local
// builds never do that.
func (d *desktop) applyAutostart() {
	want := d.engine.Settings().LaunchAtStartup
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.opts.Version == DevVersion || d.autostart != nil && *d.autostart == want {
		return
	}
	d.autostart = &want
	if err := d.setAutostart(want); err != nil {
		d.log.Error("set up starting with the system", "enabled", want, "error", err)
	}
}

// setMode switches the provider mode from the tray.
func (d *desktop) setMode(m settings.Mode) {
	d.update(func(s *settings.Settings) { s.Mode = m })
}

// setMicrophone chooses a microphone from the tray. "" is the default one.
func (d *desktop) setMicrophone(id string) {
	d.update(func(s *settings.Settings) { s.MicrophoneID = id })
}

func (d *desktop) update(change func(*settings.Settings)) {
	if err := d.engine.UpdateSettings(context.Background(), change); err != nil {
		d.log.Error("change settings from the tray", "error", err)
	}
}

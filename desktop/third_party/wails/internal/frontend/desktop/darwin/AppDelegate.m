//
//  AppDelegate.m
//  test
//
//  Created by Lea Anthony on 10/10/21.
//

#import <Foundation/Foundation.h>
#import <Cocoa/Cocoa.h>

#import "AppDelegate.h"
#import "CustomProtocol.h"
#import "message.h"

// VariantScope patch (see desktop/third_party/PATCHES.md): background mode for automated tests.
// With VARIANTSCOPE_BACKGROUND=1 the app has no Dock icon and never takes focus.
static BOOL vsBackgroundMode(void) {
    const char *value = getenv("VARIANTSCOPE_BACKGROUND");
    return value != NULL && strcmp(value, "1") == 0;
}

@implementation AppDelegate
-(BOOL)application:(NSApplication *)sender openFile:(NSString *)filename
{
   const char* utf8FileName = filename.UTF8String;
   HandleOpenFile((char*)utf8FileName);
   return YES;
}

- (BOOL)application:(NSApplication *)application continueUserActivity:(NSUserActivity *)userActivity restorationHandler:(void (^)(NSArray<id<NSUserActivityRestoring>> * _Nullable))restorationHandler {
    if ([userActivity.activityType isEqualToString:NSUserActivityTypeBrowsingWeb]) {
        NSURL *url = userActivity.webpageURL;
        if (url) {
            HandleOpenURL((char*)[[url absoluteString] UTF8String]);
            return YES;
        }
    }
    return NO;
}

- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)sender {
    return NO;
}

- (NSApplicationTerminateReply)applicationShouldTerminate:(NSApplication *)sender {
    processMessage("Q");
    return NSTerminateCancel;
}

- (void)applicationWillFinishLaunching:(NSNotification *)aNotification {
    [NSApp setActivationPolicy:vsBackgroundMode() ? NSApplicationActivationPolicyAccessory : NSApplicationActivationPolicyRegular];
    if (self.alwaysOnTop) {
        [self.mainWindow setLevel:NSFloatingWindowLevel];
    }
    if ( vsBackgroundMode() ) {
        // VariantScope patch: like Electron's background mode, the window is fully transparent,
        // click-through and shown without taking focus, so the page still draws (WebGL works).
        [self.mainWindow setAlphaValue:0.0];
        [self.mainWindow setIgnoresMouseEvents:YES];
        [self.mainWindow orderFrontRegardless];
    } else if ( !self.startHidden ) {
        [self.mainWindow makeKeyAndOrderFront:self];
    }
}

- (void)applicationDidFinishLaunching:(NSNotification *)aNotification {
    if ( !vsBackgroundMode() ) {
        [NSApp activateIgnoringOtherApps:YES];
    }
    if ( self.startFullscreen ) {
        NSWindowCollectionBehavior behaviour = [self.mainWindow collectionBehavior];
        behaviour |= NSWindowCollectionBehaviorFullScreenPrimary;
        [self.mainWindow setCollectionBehavior:behaviour];
        [self.mainWindow toggleFullScreen:nil];
    }

    if ( self.singleInstanceLockEnabled ) {
      [[NSDistributedNotificationCenter defaultCenter] addObserver:self
          selector:@selector(handleSecondInstanceNotification:) name:self.singleInstanceUniqueId object:nil];
    }
}

void SendDataToFirstInstance(char * singleInstanceUniqueId, char * message) {
    // we pass message in object because otherwise sandboxing will prevent us from sending it https://developer.apple.com/forums/thread/129437
    NSString * myString = [NSString stringWithUTF8String:message];
    [[NSDistributedNotificationCenter defaultCenter]
        postNotificationName:[NSString stringWithUTF8String:singleInstanceUniqueId]
        object:(__bridge const void *)(myString)
        userInfo:nil
        deliverImmediately:YES];
}

char* GetMacOsNativeTempDir() {
    NSString *tempDir = NSTemporaryDirectory();
    char *copy = strdup([tempDir UTF8String]);

    return copy;
}

- (void)handleSecondInstanceNotification:(NSNotification *)note;
{
    if (note.object != nil) {
        NSString * message = (__bridge NSString *)note.object;
        const char* utf8Message = message.UTF8String;
        HandleSecondInstanceData((char*)utf8Message);
    }
}

- (void)dealloc {
    [super dealloc];
}

@synthesize touchBar;

@end

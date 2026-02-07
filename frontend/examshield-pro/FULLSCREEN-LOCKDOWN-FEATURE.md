# Fullscreen Lockdown Feature Documentation

## Overview

The **Fullscreen Lockdown** feature enforces fullscreen mode during online examinations to maintain exam integrity. Students must enter and remain in fullscreen mode throughout the exam duration. Any attempt to exit fullscreen results in warnings and eventual exam termination.

## Features

### Core Functionality

1. **Pre-Exam Fullscreen Confirmation**
   - Modal appears after camera/microphone permissions are granted
   - Student must acknowledge consequences before confirming
   - Checkbox confirmation required
   - Clear messaging about termination consequences

2. **Automatic Fullscreen Entry**
   - Uses browser's native Fullscreen API
   - Cross-browser compatibility (Chrome, Firefox, Edge, Safari)
   - Handles permission denials gracefully
   - Provides retry mechanism on failure

3. **Continuous Fullscreen Monitoring**
   - Real-time detection of fullscreen exits
   - Multiple event listeners for comprehensive coverage:
     - `fullscreenchange` event (primary)
     - ESC key blocking
     - F11 key blocking
     - Tab visibility changes
   - Visual status indicator during exam

4. **Progressive Warning System**
   - **First Exit**: Warning modal with 10-second countdown
   - **Second Exit**: Automatic exam submission and termination
   - No third chances

5. **Tamper-Proof Audit Logging**
   - All fullscreen events logged with timestamp and hash
   - Immutable audit trail
   - Events logged:
     - `fullscreen-requested`
     - `fullscreen-entered`
     - `fullscreen-exit-attempt`
     - `fullscreen-warning-shown`
     - `exam-terminated-fullscreen`

## Architecture

### File Structure

```
frontend/examshield-pro/src/
├── components/shared/
│   ├── FullscreenConfirmModal.tsx       # Pre-exam confirmation modal
│   ├── FullscreenExitWarningModal.tsx   # First exit warning modal
│   └── FullscreenStatusIndicator.tsx    # Real-time status display
├── hooks/
│   └── useFullscreenLockdown.ts         # Main fullscreen monitoring hook
├── utils/
│   └── fullscreenUtils.ts               # Utility functions (API wrappers)
├── store/slices/
│   ├── examSlice.ts                     # Redux state management (updated)
│   └── dataSlice.ts                     # Audit events (updated)
└── pages/exam/
    └── TakeExam.tsx                     # Main exam interface (updated)
```

### State Management

#### Redux Store (examSlice.ts)

```typescript
fullscreenState: {
  isActive: boolean;              // Current fullscreen status
  exitAttempts: number;           // Number of exit attempts (0-2)
  warningShown: boolean;          // Whether warning modal is shown
  lastExitTimestamp: string | null; // Last exit attempt timestamp
  confirmationShown: boolean;     // Whether initial confirmation shown
  required: boolean;              // Whether fullscreen is required (configurable)
}
```

#### Actions

- `setFullscreenActive(boolean)` - Update current fullscreen status
- `incrementFullscreenExitAttempts()` - Increment exit counter
- `setFullscreenWarningShown(boolean)` - Toggle warning modal
- `setFullscreenConfirmationShown(boolean)` - Mark initial confirmation as shown
- `resetFullscreenState()` - Reset to initial state

## User Flow

### Normal Exam Flow

```
1. Student starts exam
   ↓
2. ID verification completed
   ↓
3. Camera/microphone permissions granted
   ↓
4. Fullscreen confirmation modal appears
   ↓
5. Student checks "I understand" checkbox
   ↓
6. Student clicks "Enter Fullscreen & Start Exam"
   ↓
7. Browser requests fullscreen permission
   ↓
8. Fullscreen activated
   ↓
9. Exam timer starts
   ↓
10. Student completes exam normally
   ↓
11. Exam submitted
   ↓
12. Fullscreen automatically exits
```

### Accidental Exit Flow

```
1. Student taking exam in fullscreen
   ↓
2. Student accidentally presses ESC
   ↓
3. Fullscreen exit detected
   ↓
4. Warning modal appears (blocks exam)
   ↓
5. 10-second countdown starts
   ↓
6. Student clicks "Return to Fullscreen"
   ↓
7. Fullscreen re-entered
   ↓
8. Exam continues
   ↓
9. Warning logged in audit trail
```

### Violation Flow

```
1. Student taking exam (already received 1 warning)
   ↓
2. Student attempts to exit fullscreen again
   ↓
3. Second exit detected
   ↓
4. Exam auto-submits immediately
   ↓
5. Violation logged in audit trail
   ↓
6. Fullscreen exits
   ↓
7. Redirected to dashboard with error message
   ↓
8. Exam marked as "Auto-submitted (Fullscreen Violation)"
```

## Components

### 1. FullscreenConfirmModal

**Purpose**: Pre-exam confirmation requiring explicit student acknowledgment.

**Props**:
- `isOpen: boolean` - Control modal visibility
- `examTitle: string` - Exam title to display
- `onConfirm: () => void` - Callback when student confirms
- `onCancel: () => void` - Callback when student cancels
- `onFullscreenEntered: () => void` - Callback after fullscreen activated
- `onFullscreenError: (error: string) => void` - Callback on error

**Key Features**:
- Cannot be dismissed by clicking outside or ESC
- Checkbox must be checked to enable confirmation button
- Browser compatibility detection
- Mobile device detection and alternative messaging
- Retry mechanism on permission denial
- Loading state during fullscreen activation

### 2. FullscreenExitWarningModal

**Purpose**: Warning modal shown on first fullscreen exit attempt.

**Props**:
- `isOpen: boolean` - Control modal visibility
- `onReturnToFullscreen: () => void` - Callback when student returns
- `onCountdownComplete: () => void` - Callback when countdown finishes
- `countdownDuration: number` - Countdown duration in seconds (default: 10)

**Key Features**:
- Urgent red/amber color scheme
- Animated warning icon
- Circular countdown progress indicator
- Auto-return to fullscreen after countdown
- Manual return button

### 3. FullscreenStatusIndicator

**Purpose**: Real-time fullscreen status display in exam interface.

**Props**:
- `isActive: boolean` - Current fullscreen status
- `exitAttempts: number` - Number of exit attempts
- `className?: string` - Optional custom classes

**Displays**:
- ✅ Green indicator when fullscreen active
- ⚠️ Red animated indicator when not in fullscreen
- Warning count badge if attempts > 0

### 4. useFullscreenLockdown Hook

**Purpose**: Core monitoring logic for fullscreen enforcement.

**Parameters**:
```typescript
{
  attemptId: string;             // Unique exam attempt ID
  studentId: string;             // Student ID
  enabled: boolean;              // Enable/disable monitoring
  onWarningRequired: () => void; // Callback for first exit
  onAutoSubmitRequired: () => void; // Callback for second exit
  onFullscreenChange?: (isActive: boolean) => void; // Status change callback
}
```

**Returns**:
```typescript
{
  isFullscreen: boolean;         // Current status
  exitAttempts: number;          // Exit attempt count
  warningShown: boolean;         // Warning modal status
  isMobile: boolean;             // Mobile device detection
  logFullscreenEvent: Function;  // Manual event logging
}
```

**Monitors**:
- Fullscreen API `fullscreenchange` event
- Document visibility changes (`visibilitychange`)
- Window focus loss (`blur` event)
- Keyboard shortcuts (comprehensive blocking)
- Right-click context menu (blocked)

**Blocked Keyboard Shortcuts**:

*Fullscreen Controls:*
- `ESC` - Fullscreen exit
- `F11` - Fullscreen toggle

*Developer Tools:*
- `F12` - DevTools
- `Ctrl+Shift+I` - Inspect Element
- `Ctrl+Shift+J` - Console
- `Ctrl+Shift+C` - Element picker
- `Ctrl+U` - View Source

*Tab & Window Switching:*
- `Ctrl+Tab` - Next tab
- `Ctrl+Shift+Tab` - Previous tab
- `Alt+Tab` - Window switching
- `Ctrl+W` - Close tab
- `Ctrl+T` - New tab
- `Ctrl+N` - New window

*System Actions:*
- `Ctrl+S` - Save page
- `Ctrl+P` - Print
- `Alt+F4` - Close window
- `Ctrl+Shift+Esc` - Task Manager (Windows)
- `Meta/Windows Key` - Start menu

**Event Detection**:
- Tab switching → Treated as exit attempt
- Window minimization → Treated as exit attempt
- Focus loss (Alt+Tab, user switching) → Treated as exit attempt
- DevTools access attempts → Logged as violation
- All events logged with timestamp and detailed context

## Utilities

### fullscreenUtils.ts

Helper functions for cross-browser fullscreen operations:

#### `isFullscreenSupported(): boolean`
Checks if browser supports Fullscreen API.

#### `isFullscreen(): boolean`
Returns current fullscreen status.

#### `requestFullscreen(): Promise<void>`
Requests fullscreen mode. Handles cross-browser prefixes.

#### `exitFullscreen(): Promise<void>`
Exits fullscreen mode. Handles cross-browser prefixes.

#### `getFullscreenChangeEvent(): string`
Returns browser-specific fullscreen change event name.

#### `isMobileDevice(): boolean`
Detects mobile devices based on user agent and screen width.

#### `getBrowserName(): string`
Returns current browser name.

#### `hasFullscreenSupport()`
Returns comprehensive support information:
```typescript
{
  supported: boolean;
  browser: string;
  mobile: boolean;
  message?: string; // Error or warning message
}
```

## Browser Compatibility

### Supported Browsers

| Browser | Version | Fullscreen Support | Notes |
|---------|---------|-------------------|-------|
| Chrome | 71+ | ✅ Full | Recommended |
| Firefox | 64+ | ✅ Full | Recommended |
| Edge | 79+ | ✅ Full | Recommended |
| Safari | 13+ | ⚠️ Limited | May have iOS restrictions |
| Opera | 58+ | ✅ Full | - |

### Mobile Support

- **iOS Safari**: Limited fullscreen API support. Alternative monitoring via visibility changes.
- **Android Chrome**: Full support on Android 5+.
- **Mobile Detection**: Automatically detects and shows appropriate warnings.

### Unsupported Browsers

If browser doesn't support Fullscreen API:
- Exam is **blocked from starting**
- Error modal shown with browser compatibility message
- Student directed to use supported browser

## Security Considerations

### Attack Vectors Addressed

1. **ESC Key Press**: Blocked via `keydown` event listener
2. **F11 Toggle**: Blocked via `keydown` event listener
3. **Browser Controls**: Detected via `fullscreenchange` event
4. **Alt+Tab**: Logged via `visibilitychange` event
5. **Browser Minimized**: Detected via window blur events
6. **DevTools**: Not blocked (optional advanced detection)

### Limitations

- Cannot prevent browser-level fullscreen exits (e.g., browser crash)
- Cannot prevent physical hardware actions (e.g., power button)
- Network disconnections handled separately by offline sync system

## Configuration

### Per-Exam Settings (Future Enhancement)

Admins can configure in exam settings:

```typescript
{
  fullscreenRequired: true,           // Enable/disable enforcement
  maxFullscreenExits: 1,              // Number of allowed exits before termination
  fullscreenWarningDuration: 10,     // Warning countdown seconds
  autoReenterFullscreen: false        // Auto vs manual fullscreen return
}
```

### Current Defaults

- **Required**: Yes (all exams)
- **Max Exits**: 1 warning, then terminate
- **Warning Duration**: 10 seconds
- **Auto Return**: Manual via button

## Instructor/Admin View

### Audit Log Viewer

Instructors can view:
- Timeline of fullscreen events per student
- Exit attempt timestamps
- Warning acknowledgments
- Termination events

### Exam Monitoring Dashboard

Real-time indicators:
- 🟢 Student in fullscreen (normal)
- ⚠️ Student exited fullscreen (warning shown)
- 🔴 Exam terminated (violation)

### Attempt Review

Exam attempts show:
- Badge: "Fullscreen Violation" (red) if terminated
- Status: "Auto-submitted" with reason
- Detailed audit log attached

## Testing

### Test Scenarios

#### Scenario 1: Normal Flow ✅
```
1. Start exam
2. Grant camera permissions
3. Confirm fullscreen
4. Enter fullscreen successfully
5. Complete exam
6. Submit normally
Expected: No warnings, clean attempt
```

#### Scenario 2: Accidental Exit ⚠️
```
1. Start exam in fullscreen
2. Press ESC accidentally
3. Warning modal appears
4. Click "Return to Fullscreen"
5. Complete exam
Expected: 1 warning logged, exam completes
```

#### Scenario 3: Intentional Violation 🔴
```
1. Start exam in fullscreen
2. Exit fullscreen (first time) → Warning
3. Exit fullscreen (second time) → Auto-submit
Expected: Exam terminated, violation logged
```

#### Scenario 4: Browser Not Supported 🚫
```
1. Open exam in unsupported browser
2. Fullscreen modal shows error
3. Cannot proceed
Expected: Exam blocked, clear error message
```

#### Scenario 5: Permission Denied 🚫
```
1. Click "Enter Fullscreen"
2. Browser prompts permission
3. Click "Deny"
4. Error shown with retry button
Expected: Can retry, exam doesn't start until granted
```

## Troubleshooting

### Common Issues

#### Issue: Fullscreen won't enter
**Solution**: 
- Check browser compatibility
- Ensure browser allows fullscreen (check site settings)
- Try refreshing page
- Clear browser cache

#### Issue: ESC key still exits fullscreen
**Reason**: Browser-level fullscreen exits cannot be fully prevented.
**Behavior**: First exit triggers warning, second terminates exam.

#### Issue: Mobile device shows warning
**Reason**: Mobile browsers have limited fullscreen support.
**Behavior**: Alternative monitoring via tab visibility changes.

#### Issue: Exam terminated unfairly
**Investigation**:
- Check audit logs for exit timestamps
- Verify no browser crashes or network issues
- Review fullscreen event sequence

## Future Enhancements

### Planned Features

1. **Per-Exam Configuration**
   - Allow admins to disable fullscreen for specific exams
   - Customize warning count per exam
   - Adjust countdown duration

2. **Grace Period**
   - Brief grace period for accidental exits (2-3 seconds)
   - Don't count as violation if immediately returned

3. **Advanced Detection**
   - Detect DevTools opening
   - Monitor multiple displays
   - Detect virtual machines

4. **Analytics Dashboard**
   - Fullscreen violation statistics
   - Browser compatibility report
   - Success rate metrics

5. **Accessibility Improvements**
   - Screen reader enhancements
   - High contrast mode support
   - Keyboard navigation optimization

## API Reference

### Redux Actions

```typescript
// Set fullscreen active status
dispatch(setFullscreenActive(true));

// Increment exit attempts
dispatch(incrementFullscreenExitAttempts());

// Show/hide warning
dispatch(setFullscreenWarningShown(true));

// Mark confirmation shown
dispatch(setFullscreenConfirmationShown(true));

// Reset fullscreen state
dispatch(resetFullscreenState());
```

### Audit Event Types

```typescript
type FullscreenEventType =
  | "fullscreen-requested"         // Student clicked enter fullscreen
  | "fullscreen-entered"           // Successfully entered fullscreen
  | "fullscreen-exit-attempt"      // Detected fullscreen exit
  | "fullscreen-warning-shown"     // Warning modal displayed
  | "exam-terminated-fullscreen";  // Exam auto-submitted due to violation
```

### Event Logging

```typescript
logFullscreenEvent(
  type: FullscreenEventType,
  details: string
): void
```

## Support

For issues or questions:
- Check audit logs for detailed event history
- Review browser console for error messages
- Ensure browser is up-to-date and supported
- Contact technical support with attempt ID and timestamp

---

**Version**: 1.0.0  
**Last Updated**: February 8, 2026  
**Status**: Production Ready  

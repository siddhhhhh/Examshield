# Fullscreen Lockdown - Quick Start Guide

## For Students

### What is Fullscreen Lockdown?

Fullscreen Lockdown ensures exam integrity by requiring you to remain in fullscreen mode throughout your exam. This prevents access to other applications, websites, or resources during the examination.

### Taking an Exam with Fullscreen

#### Step 1: Start Exam
1. Navigate to your exam
2. Click "Start Exam"

#### Step 2: Grant Permissions
1. Allow camera and microphone access when prompted
2. These are required for proctoring

#### Step 3: Fullscreen Confirmation
1. Read the fullscreen requirements carefully
2. Check the box: "I understand that exiting fullscreen will end my exam"
3. Click "Enter Fullscreen & Start Exam"

#### Step 4: Browser Permission
1. Your browser will request fullscreen permission
2. Click "Allow" or "Enter Fullscreen"
3. The exam timer will start automatically

#### Step 5: Take Your Exam
1. Stay in fullscreen mode
2. You'll see a green indicator showing "Fullscreen Active"
3. Complete your exam normally

#### Step 6: Submit
1. When finished, click "Submit Exam"
2. Fullscreen will automatically exit after submission

### ⚠️ Important Warnings

#### First Exit Attempt
- **What happens**: A warning modal appears
- **Countdown**: 10 seconds to return to fullscreen
- **Action**: Click "Return to Fullscreen" immediately
- **Result**: Exam continues normally
- **Logged**: This attempt is recorded in your audit log

#### Second Exit Attempt
- **What happens**: Your exam is IMMEDIATELY TERMINATED
- **Auto-submit**: All completed answers are submitted
- **Cannot resume**: You cannot return to the exam
- **Result**: Your attempt is marked as "Auto-submitted (Fullscreen Violation)"

### Common Mistakes to Avoid

❌ **DO NOT**:
- Press ESC key (fullscreen exit)
- Press F11 key (fullscreen toggle)
- Press F12 or Ctrl+Shift+I (DevTools - logged as violation)
- Switch tabs (Ctrl+Tab, Ctrl+Shift+Tab)
- Switch windows (Alt+Tab - triggers violation)
- Switch users (triggers violation)
- Click browser minimize/maximize buttons
- Open DevTools, Console, or View Source
- Right-click (context menu disabled)
- Try to open new tabs (Ctrl+T) or windows (Ctrl+N)
- Try to close tab (Ctrl+W) or window (Alt+F4)
- Assume you'll get multiple warnings (only ONE warning!)

✅ **DO**:
- Keep your workspace clear and organized
- Close ALL other applications before starting
- Disable notifications (Windows, Mac, browser)
- Tell others you're taking an exam (avoid interruptions)
- Ensure stable internet connection
- Use a supported browser (Chrome, Firefox, or Edge)
- Test fullscreen before exam day
- Read all instructions carefully

### Supported Browsers

| Browser | Recommended Version |
|---------|-------------------|
| Chrome | 90+ |
| Firefox | 88+ |
| Edge | 90+ |

### Mobile Devices

- Full exam functionality on mobile may be limited
- Fullscreen support varies by mobile browser
- Desktop browsers strongly recommended for exams

### What if Something Goes Wrong?

#### Browser Doesn't Support Fullscreen
- **Error shown**: "Your browser does not support fullscreen mode"
- **Solution**: Switch to Chrome, Firefox, or Edge
- **Action**: The exam will not start until you use a supported browser

#### Accidentally Exited Once
- **Warning shown**: Red modal with countdown
- **Action**: Click "Return to Fullscreen" immediately
- **Result**: Exam continues, warning logged

#### Computer Crashed During Exam
- **Recovery**: Exam state is saved automatically
- **Action**: Return to exam page and resume
- **Timer**: Continues with 30-second grace period
- **Fullscreen**: You'll need to re-enter fullscreen

#### Lost Internet Connection
- **Offline mode**: Answers saved locally
- **Timer**: Continues running
- **Fullscreen**: Remains enforced
- **Sync**: Answers sync when connection restored

## For Instructors

### Enabling Fullscreen

Currently, fullscreen is **required for all exams** by default. Future versions will allow per-exam configuration.

### Monitoring Students

#### Real-Time Monitoring

During exam:
- Green status: Student in fullscreen
- Yellow status: Student received warning
- Red status: Exam terminated due to violation

#### After Exam

View audit logs to see:
- When fullscreen was entered
- Any exit attempts
- Warning modal displays
- Termination events

### Reviewing Violations

1. Navigate to Exam Attempts
2. Look for badge: "Fullscreen Violation"
3. Click attempt to view detailed audit log
4. Review timeline of events
5. Verify violation was legitimate

### Common Student Questions

**Q: "Can I minimize the browser?"**  
A: No, this will exit fullscreen and trigger a warning.

**Q: "What if I need to use a calculator?"**  
A: If allowed, use the browser-based calculator provided in the exam interface. Physical calculators are permitted as they don't require exiting fullscreen.

**Q: "What if my internet disconnects?"**  
A: The timer continues and answers are saved locally. Fullscreen remains active. Reconnect and continue.

**Q: "Can I pause the exam?"**  
A: No, exams cannot be paused. Plan your time accordingly.

**Q: "What if my computer crashes?"**  
A: The exam state is saved automatically. Return to the exam page and click resume. You'll have a 30-second grace period where lost time won't be deducted.

## For Administrators

### System Configuration

Edit [examSlice.ts](src/store/slices/examSlice.ts) initial state:

```typescript
fullscreenState: {
  required: true,  // Set to false to disable globally
  // ... other settings
}
```

### Per-Exam Configuration (Planned)

Future feature will allow:
```typescript
examSettings: {
  fullscreenRequired: boolean;
  maxFullscreenExits: number;
  warningDuration: number;
}
```

### Audit Log Analysis

Query fullscreen events:
```sql
SELECT * FROM audit_events 
WHERE type IN (
  'fullscreen-requested',
  'fullscreen-entered', 
  'fullscreen-exit-attempt',
  'fullscreen-warning-shown',
  'exam-terminated-fullscreen'
)
AND attemptId = 'attempt-id-here';
```

### Troubleshooting

#### High Violation Rate

**Possible Causes**:
- Students not reading instructions
- Browser compatibility issues
- Accidental key presses

**Solutions**:
- Add pre-exam instructions page
- Require practice exam first
- Provide browser requirements upfront

#### Students Report Unfair Termination

**Investigation Steps**:
1. Check audit log timestamps
2. Verify no browser crashes
3. Review network stability logs
4. Check proctoring video if available

**Resolution**:
- Review case-by-case
- Allow exam retake if legitimate issue
- Update warning messaging if needed

### Security Recommendations

1. **Enable proctoring**: Combine fullscreen with camera monitoring
2. **Review audit logs**: Check for patterns in violations
3. **Educate students**: Provide clear instructions before exam
4. **Test beforehand**: Require practice exam with fullscreen
5. **Monitor actively**: Watch real-time dashboard during exams

## Testing Checklist

Before deploying to production:

### Functional Testing
- [ ] Fullscreen confirmation modal appears
- [ ] Checkbox must be checked to proceed
- [ ] Fullscreen activates on button click
- [ ] Exam timer starts after fullscreen
- [ ] Green indicator shows during exam
- [ ] ESC key press triggers warning
- [ ] Warning modal displays correctly
- [ ] Countdown works properly
- [ ] Return to fullscreen functions
- [ ] Second exit terminates exam
- [ ] Auto-submit works correctly
- [ ] Audit events are logged
- [ ] Dashboard redirect works

### Browser Testing
- [ ] Chrome (Windows)
- [ ] Chrome (Mac)
- [ ] Firefox (Windows)
- [ ] Firefox (Mac)
- [ ] Edge (Windows)
- [ ] Safari (Mac) - with limitations note

### Edge Cases
- [ ] Browser crashes mid-exam
- [ ] Network disconnection
- [ ] Multiple monitor setup
- [ ] High DPI displays
- [ ] Screen recording software running
- [ ] Virtual machine environment

### Accessibility
- [ ] Screen reader announcements
- [ ] Keyboard navigation
- [ ] High contrast mode
- [ ] Focus management
- [ ] ARIA labels

## Support Resources

- **Documentation**: [FULLSCREEN-LOCKDOWN-FEATURE.md](FULLSCREEN-LOCKDOWN-FEATURE.md)
- **Code**: `src/components/shared/Fullscreen*.tsx`
- **Hook**: `src/hooks/useFullscreenLockdown.ts`
- **Utils**: `src/utils/fullscreenUtils.ts`
- **State**: `src/store/slices/examSlice.ts`

## FAQs

### Q: Can I disable fullscreen for specific students with accommodations?

A: Not currently. This is a planned feature. Contact support for manual exam administration.

### Q: Does fullscreen work in incognito/private mode?

A: Yes, as long as the browser supports fullscreen API.

### Q: What about students with multiple monitors?

A: Fullscreen only affects the primary browser window. Additional monitors could theoretically be used. Consider combining with room scanning protocols.

### Q: Can students use screen sharing software?

A: Screen sharing software typically requires exiting fullscreen or overlaying windows. This would trigger violations.

### Q: How do I handle legitimate browser crashes?

A: Check audit logs for crash vs intentional exit. Allow exam resume if crash is verified.

### Q: What's logged in the blockchain?

A: Exam submission data including violation status. Full audit trail is in the database.

---

**Quick Links**:
- [Full Documentation](FULLSCREEN-LOCKDOWN-FEATURE.md)
- [Component Examples](#components)
- [Troubleshooting](#troubleshooting)
- [Testing Checklist](#testing-checklist)

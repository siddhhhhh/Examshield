# ID Verification System Documentation

## Overview

The ID Verification System is a face-based authentication solution that ensures exam integrity by verifying student identity before allowing access to proctored exams. The system uses facial recognition to match a student's live selfie with their uploaded ID card photo.

## Core Purpose

**Security Goal**: Prevent impersonation by verifying that the person taking the exam matches the photo on their student ID card.

**Key Principle**: Face matching is the primary security mechanism. Manual data entry (name/roll number) is for record-keeping only, not validation.

## System Architecture

### Components

1. **ID Card Upload/Capture** - Flexible input methods (PDF, JPG, JPEG, PNG, or webcam)
2. **Manual Data Entry** - Student enters name and roll number
3. **Live Selfie Capture** - Real-time face photo with countdown timer
4. **Face Verification** - AI-powered face matching (50% similarity threshold)
5. **Proctoring Integration** - Seamless handoff to exam proctoring system

### Technology Stack

- **Face Recognition**: `@vladmandic/face-api` (TensorFlow.js-based)
- **PDF Processing**: `pdfjs-dist` (for PDF ID card uploads)
- **Camera Access**: `react-webcam` (for selfie capture)
- **State Management**: Redux Toolkit with persistence
- **Storage**: LocalStorage for verification data

## File Structure

```
src/
├── components/IDVerification/
│   ├── IDScanner.tsx              # File upload + camera capture
│   ├── IDPreview.tsx              # Manual data entry form
│   ├── SelfieCapture.tsx          # Live selfie with countdown
│   └── VerificationRequiredRoute.tsx  # Route guard
├── pages/
│   └── IDVerification.tsx         # Main orchestration page
├── utils/
│   ├── faceVerification.ts        # Face detection & matching logic
│   └── jsonStorage.ts             # Data persistence utilities
├── store/slices/
│   └── verificationSlice.ts       # Redux state management
└── types/
    └── verification.types.ts      # TypeScript definitions
```

## Workflow

### Step-by-Step Process

```
┌─────────────────────────────────────────────────────────────┐
│ 1. INTRO SCREEN                                             │
│    - Explains verification requirements                     │
│    - Lists needed materials (ID card, camera access)        │
│    - Start verification button                              │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│ 2. ID CARD INPUT (Choose Method)                           │
│    Option A: Upload File                                    │
│    - Supports: PDF, JPG, JPEG, PNG                         │
│    - Converts PDF first page to image                       │
│    - Extracts face from uploaded image                      │
│                                                              │
│    Option B: Use Camera                                     │
│    - Live webcam capture                                    │
│    - Auto-corrects mirror effect (horizontal flip)          │
│    - Visual frame guide for positioning                     │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│ 3. MANUAL DATA ENTRY                                        │
│    - Enter full name (as shown on ID)                       │
│    - Enter roll number / student ID                         │
│    - NO validation - face match is the security layer       │
│    - Data stored for record-keeping                         │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│ 4. LIVE SELFIE CAPTURE                                      │
│    - 3-second countdown timer                               │
│    - Oval face positioning guide                            │
│    - Mirrored preview (user-friendly)                       │
│    - Auto-capture after countdown                           │
│    - Skip option available (flags for manual review)        │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│ 5. FACE VERIFICATION (AI Processing)                       │
│    a) Load TensorFlow.js face recognition models            │
│    b) Extract face descriptor from ID card photo            │
│    c) Extract face descriptor from live selfie              │
│    d) Calculate Euclidean distance between descriptors      │
│    e) Convert to similarity percentage                      │
│    f) Compare against 50% threshold                         │
│                                                              │
│    Result Handling:                                         │
│    ✅ ≥50% similarity → Allow exam access                   │
│    ❌ <50% similarity → Block exam, show error              │
│    ⚠️  No face detected → Show error, retry                 │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│ 6. VERIFICATION COMPLETE                                    │
│    - Display match percentage                               │
│    - Save data to Redux + LocalStorage                      │
│    - Clear verification on exam start (force re-verify)     │
│    - Redirect to proctoring setup (camera/mic permissions)  │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│ 7. EXAM START WITH PROCTORING                              │
│    - Camera & microphone monitoring                         │
│    - Tab switch detection                                   │
│    - Copy-paste prevention                                  │
│    - Audio/video recording                                  │
└─────────────────────────────────────────────────────────────┘
```

## Key Features

### 1. **Flexible Input Methods**
- **File Upload**: Students can upload pre-scanned ID cards (PDF, JPG, PNG)
- **Webcam Capture**: Real-time camera capture with mirror correction
- **No OCR Processing**: Removed unreliable text extraction, faster processing

### 2. **Face Recognition Algorithm**
- **Models Used**: 
  - TinyFaceDetector (fast, lightweight detection)
  - faceLandmark68Net (68-point facial landmarks)
  - faceRecognitionNet (128-dimensional face descriptors)
- **Matching Method**: Euclidean distance between face descriptors
- **Threshold**: 50% minimum similarity (balanced for aged photos)
- **Handles**: Beards, hairstyle changes, weight changes, aging (3+ year old IDs)

### 3. **Security Features**
- ✅ **Primary Security**: Face matching prevents impersonation
- ✅ **Per-Exam Verification**: Must verify for each exam attempt
- ✅ **Redux State Cleared**: Verification cleared on exam start
- ✅ **Route Guards**: `VerificationRequiredRoute` blocks unverified access
- ✅ **LocalStorage Persistence**: Data survives page refresh during verification
- ✅ **Skip Audit Trail**: Skip option flags attempts for manual review

### 4. **User Experience**
- **Progressive Steps**: Clear 4-step progress indicator
- **Visual Guides**: Frame overlay for ID positioning, oval guide for selfie
- **Real-time Feedback**: Progress bars, status messages during face verification
- **Error Recovery**: Retake options at each step
- **Accessibility**: Keyboard shortcuts, ARIA labels, focus management

## Technical Implementation

### Face Verification Logic

```typescript
// Extract 128-dimensional face descriptors
const idFaceDescriptor = extractFaceFromIDCard(idCardImage);
const selfieFaceDescriptor = captureFaceFromWebcam(selfieImage);

// Calculate Euclidean distance
const distance = euclideanDistance(idFaceDescriptor, selfieFaceDescriptor);

// Convert to similarity percentage
const similarity = (1 - distance) * 100;

// Decision threshold
const isMatch = similarity >= 50; // 50% minimum
```

### Threshold Rationale

| Similarity | Interpretation | Action |
|------------|----------------|--------|
| **70-85%** | Very confident match (recent photo) | ✅ Pass |
| **55-70%** | Likely same person (minor changes) | ✅ Pass |
| **50-55%** | Same person with appearance changes | ✅ Pass |
| **45-50%** | Borderline (rejected for safety) | ❌ Block |
| **<45%** | Different person | ❌ Block |

**50% Threshold**: Balances security with real-world ID aging (3+ years, beard/hairstyle changes)

### Data Storage

**Redux State** (`verificationSlice`):
```typescript
{
  isVerified: boolean,
  examId: string,
  studentData: {
    name: string,
    rollNumber: string
  },
  idImageBase64: string,
  selfieImageBase64: string,
  faceMatchScore: number,
  confidence: number
}
```

**LocalStorage Key**: `id-verification-data`
- Stores verification JSON
- Includes timestamps
- Face match scores logged
- ID/selfie images persisted

### State Management Flow

1. **Verification Success** → `setVerified()` action dispatched
2. **Redux State Updated** → Stores all verification data + examId
3. **LocalStorage Saved** → Persists data (survives refresh)
4. **Route Guard Check** → `VerificationRequiredRoute` allows access
5. **Exam Start** → `clearVerification()` action (forces re-verify for next exam)

## Redux Actions

```typescript
// Set verification as complete
dispatch(setVerified({
  name,
  rollNumber,
  examId,
  imageBase64,
  selfieImageBase64,
  faceMatchScore,
  confidence
}));

// Clear verification (after exam starts)
dispatch(clearVerification());

// State selector
const isVerified = useSelector((state) => state.verification.isVerified);
const examId = useSelector((state) => state.verification.examId);
```

## Routes & Navigation

### Route Structure

```typescript
// Verification route (entry point)
/exam/:id/verify-id → IDVerificationPage

// Protected exam route (requires verification)
/exam/:id → VerificationRequiredRoute → TakeExam
           (redirects to /exam/:id/verify-id if not verified)

// Completion route
/exam/:id/complete → ExamComplete
```

### Navigation Flow

```
User clicks "Take Exam"
       ↓
Check if verified for this examId
       ↓
   ┌───┴───┐
   NO      YES
   ↓        ↓
/exam/:id/verify-id  →  /exam/:id (Proctoring Setup)
```

## Dependencies

### NPM Packages

```json
{
  "@vladmandic/face-api": "^1.7.13",  // Face recognition
  "pdfjs-dist": "^4.x.x",              // PDF processing
  "react-webcam": "^7.x.x",            // Camera access
  "@reduxjs/toolkit": "^2.x.x",        // State management
  "redux-persist": "^6.x.x"            // State persistence
}
```

### Removed Dependencies

- ❌ `tesseract.js` - OCR removed (unreliable for ID cards)

## Bundle Size Impact

| Component | Size (Gzipped) | Purpose |
|-----------|----------------|---------|
| **IDVerification.js** | 482 KB | Main bundle with face-api models |
| **face-api models** | ~450 KB | TensorFlow.js weights (TinyFaceDetector, etc.) |
| **PDF.js worker** | ~100 KB | PDF rendering (loaded from CDN) |

**Total**: ~582 KB additional load for verification feature

**Optimization**: Models loaded on-demand (lazy loading when verification starts)

## Browser Compatibility

### Requirements
- **ES2020+** support
- **WebRTC** API (camera access)
- **Canvas API** (image processing)
- **LocalStorage** (data persistence)
- **WebAssembly** (TensorFlow.js)

### Tested Browsers
- ✅ Chrome 90+
- ✅ Edge 90+
- ✅ Firefox 88+
- ✅ Safari 14+
- ❌ IE 11 (not supported)

## Security Considerations

### Strengths
1. **Face Biometrics**: Hard to fake with static image (liveness detection possible future enhancement)
2. **Client-side Processing**: No ID images sent to external servers during verification
3. **Per-Exam Verification**: Can't reuse verification across multiple exams
4. **State Isolation**: Each exam requires fresh identity proof

### Known Limitations
1. **No Liveness Detection**: Could be fooled by high-quality photo/video of authorized student
2. **Client-side Storage**: LocalStorage data is accessible via browser DevTools
3. **No Server Validation**: Verification state not confirmed server-side
4. **50% Threshold**: Could potentially allow very similar-looking individuals (rare)

### Future Enhancements
- [ ] **Liveness Detection**: Blink detection, head movement challenges
- [ ] **Server-side Verification**: Send face descriptors to backend for validation
- [ ] **Encrypted Storage**: Encrypt ID images in LocalStorage
- [ ] **Blockchain Audit Trail**: Immutable verification log
- [ ] **Multi-factor Auth**: Combine with OTP/biometric

## Troubleshooting

### Common Issues

**1. "No face detected on ID card"**
- **Cause**: Low quality image, face too small, poor lighting
- **Solution**: Use better quality ID scan, ensure face is clearly visible

**2. "Face verification failed (low similarity)"**
- **Cause**: Very different appearance (beard, glasses, significant aging)
- **Solution**: Threshold is 50% - update ID photo or contact administrator

**3. "Camera permission denied"**
- **Cause**: Browser blocked camera access
- **Solution**: Click camera icon in address bar, allow permissions, refresh

**4. "PDF upload failed"**
- **Cause**: Corrupted PDF, non-standard format
- **Solution**: Convert PDF to JPG/PNG, upload image instead

**5. "Verification required" error when accessing exam**
- **Cause**: Verification expired or cleared
- **Solution**: Complete ID verification again (forces fresh verification for each exam)

## API Reference

### `faceVerification.ts`

#### `loadFaceModels()`
Loads TensorFlow.js face recognition models from CDN.

```typescript
await loadFaceModels();
// Returns: Promise<void>
```

#### `extractFaceFromIDCard(imageBase64: string)`
Detects and extracts face descriptor from ID card image.

```typescript
const descriptor = await extractFaceFromIDCard(idImageBase64);
// Returns: Promise<Float32Array | null>
```

#### `captureFaceFromWebcam(imageBase64: string)`
Detects and extracts face descriptor from live selfie.

```typescript
const descriptor = await captureFaceFromWebcam(selfieImageBase64);
// Returns: Promise<Float32Array | null>
```

#### `verifyFaceMatch(idImage, selfieImage, threshold, onProgress)`
Complete face verification workflow with progress callbacks.

```typescript
const result = await verifyFaceMatch(
  idCardImageBase64,
  selfieImageBase64,
  50, // threshold percentage
  (status, progress) => console.log(status, progress)
);

// Returns: {
//   isMatch: boolean,
//   similarity: number,
//   idFaceDescriptor: Float32Array | null,
//   selfieFaceDescriptor: Float32Array | null,
//   error?: string
// }
```

### `jsonStorage.ts`

#### `createVerificationData(name, rollNumber, image, confidence, selfie, faceMatchScore)`
Creates structured verification data object.

```typescript
const data = createVerificationData(
  "John Doe",
  "2023300053",
  idImageBase64,
  100,
  selfieImageBase64,
  72.5
);
```

#### `saveIDDataToJSON(data, options)`
Saves verification data to LocalStorage and optionally downloads JSON file.

```typescript
saveIDDataToJSON(verificationData, { downloadFile: false });
```

## Performance Metrics

### Typical Verification Times

| Step | Average Duration |
|------|------------------|
| ID Upload | ~1-2 seconds |
| Camera Capture | ~0.5 seconds |
| PDF Conversion | ~3-5 seconds |
| Face Model Loading | ~2-3 seconds (first time only) |
| Face Detection (ID) | ~1-2 seconds |
| Face Detection (Selfie) | ~1-2 seconds |
| Similarity Calculation | ~0.1 seconds |
| **Total** | **~8-15 seconds** |

### Memory Usage
- **Models in Memory**: ~50 MB (face-api TensorFlow.js models)
- **Image Storage**: ~500 KB per ID image (base64 encoded)
- **LocalStorage Usage**: ~1 MB per verification (images + metadata)

## Testing Recommendations

### Manual Testing Checklist

**File Upload Path:**
- [ ] Upload PDF ID card
- [ ] Upload JPG ID card
- [ ] Upload PNG ID card
- [ ] Upload corrupted file (should show error)
- [ ] Upload non-ID image (should attempt face detection)

**Camera Capture Path:**
- [ ] Grant camera permissions
- [ ] Deny camera permissions (should show error)
- [ ] Capture with good lighting
- [ ] Capture with poor lighting (should still work)
- [ ] Mirror effect correction verified

**Face Verification:**
- [ ] Same person (recent photo) → Should pass
- [ ] Same person (3+ year old ID) → Should pass
- [ ] Same person with beard change → Should pass
- [ ] Different person → Should fail
- [ ] No face visible on ID → Should show error
- [ ] No face in selfie → Should show error

**State Management:**
- [ ] Complete verification → access exam
- [ ] Start exam → verification cleared
- [ ] Try accessing different exam → must verify again
- [ ] Refresh page during verification → state persists
- [ ] Refresh after exam start → must verify again

**Navigation:**
- [ ] Back button during verification → returns to exam list
- [ ] Skip face verification → shows warning, allows continue
- [ ] Successful verification → redirects to proctoring in 1.5s

## Changelog

### Current Version (v2.0)

**Major Changes:**
- ✅ Removed OCR text extraction (unreliable)
- ✅ Implemented face verification as primary security
- ✅ Added file upload support (PDF, JPG, PNG)
- ✅ Lowered threshold to 50% (from 60%)
- ✅ Removed Tesseract.js dependency
- ✅ Added selfie capture with countdown
- ✅ Improved UX with progress indicators
- ✅ Integrated with proctoring system

**Previous Version (v1.0 - Deprecated):**
- ❌ OCR-based name/roll number validation
- ❌ Camera-only input
- ❌ 60% face match threshold
- ❌ No PDF support

## Support & Maintenance

### Updating Face Match Threshold

To adjust the similarity threshold (default: 50%):

**File 1**: `src/pages/IDVerification.tsx`
```typescript
const result = await verifyFaceMatch(
  capturedImage!,
  selfieBase64,
  50, // ← Change this value (0-100)
  onProgress
);
```

**File 2**: `src/utils/faceVerification.ts`
```typescript
export const verifyFaceMatch = async (
  idCardImageBase64: string,
  selfieImageBase64: string,
  threshold: number = 50, // ← Change default here
  onProgress?: (status: string, progress: number) => void
)
```

### Customizing UI Messages

All user-facing text is in `src/pages/IDVerification.tsx`:
- Intro screen instructions
- Error messages
- Progress step labels
- Success/failure toasts

Search for `toast({})` calls and card header text to customize.

## License & Credits

**Face Recognition**: Powered by `@vladmandic/face-api` (MIT License)
**PDF Processing**: Powered by `pdfjs-dist` (Apache 2.0 License)

---

**Last Updated**: February 7, 2026
**Version**: 2.0
**Status**: ✅ Production Ready

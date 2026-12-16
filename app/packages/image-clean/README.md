# image-clean

Redraws a photo in the browser as a new JPEG, so the location, phone model and time stored inside the file are left behind. It then checks the bytes and throws an error if anything is left. No dependencies.

## Use

```js
import { cleanImage, describeMetadata } from '@nip/image-clean'

const file = input.files[0]
describeMetadata(new Uint8Array(await file.arrayBuffer())) // what the original holds, to show the user
const cleaned = await cleanImage(file)                     // send this one, never the original
```

`cleanImage` needs a browser. `sniff`, `describeMetadata`, `jpegMetadataSegments` and `stripJpegSegments` also run in Node 22.

## Traps

- **The picture itself can still identify someone**: faces, name tags, the view from a window. Tell the user.
- **Browsers add their own metadata when they export a JPEG**, such as a colour profile. That is why the result is stripped and checked again.
- **Apply the rotation before you drop it.** Phones store it in the same block as the location.
- **Some browsers cannot open HEIC photos.** Show an error. Do not send the original instead.

Tests: `npm test` (the byte checks; the redraw itself was checked by hand in a browser).

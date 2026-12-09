import { clearBackground } from './backgroundPixels'

self.onmessage = (event: MessageEvent<{image:ImageData; point?:{x:number; y:number}}>) => {
  const {image,point} = event.data
  const changed = clearBackground(image.data,image.width,image.height,point)
  self.postMessage(changed ? image : null, {transfer:[image.data.buffer]})
}

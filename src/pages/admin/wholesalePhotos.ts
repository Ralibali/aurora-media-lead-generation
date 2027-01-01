// Approved wholesale photos can only enter a hidden, empty draft in this shop.
// Only the existing admin service can write the private object and catalog.
type Product = {sku: string; draftRef?: string; active: boolean; images: string[]};
type Source = {external_id: string; metadata: {
  channel?: string; platform: string; review_ref?: string; publication_status?: string;
  image_rights_confirmed?: boolean; internal_image_reference?: string;
}};
type Job<T> = {product: T; reference: string};

export function supplierPhoto(d?: Source) {
  const m = d?.metadata;
  const url = m?.internal_image_reference;
  if (!url || m.image_rights_confirmed !== true || m.publication_status !== "draft_only" || m.channel !== "agility") return "";
  if (m.platform === "Ankorstore" && /^https:\/\/img-cdn\.ankorstore\.com\/api\/ankordam\/v1\/resize\/products\/images\/[a-f0-9-]{10,40}\.jpg\?dpr=1&h=300&w=300&func=fit&force_format=webp$/.test(url)) return url;
  if (m.platform === "Faire" && /^https:\/\/cdn\.faire\.com\/fastly\/[a-f0-9]{64}\.(?:png|jpeg)\?width=360$/.test(url)) return url;
  return "";
}

export function photoQueue<T extends Product>(channel: string, products: T[], sources: Map<string, Source>): Job<T>[] {
  if (channel !== "agility") return [];
  return products.flatMap(product => {
    if (product.active !== false || product.images.length || !product.draftRef) return [];
    const d = sources.get(product.draftRef);
    if (!d || d.external_id !== product.draftRef || d.metadata.review_ref !== product.sku) return [];
    const reference = supplierPhoto(d);
    return reference ? [{product, reference}] : [];
  });
}

export async function fetchPhoto(reference: string) {
  const large = reference.replace("width=360", "width=1200").replace("h=300&w=300", "h=1200&w=1200");
  for (const url of new Set([large, reference])) {
    try {
      // Never use adminFetch here. Supplier requests must have no credentials.
      const res = await fetch(url, {credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(12000)});
      if (!res.ok || Number(res.headers.get("content-length")) > 12 * 1024 * 1024) continue;
      const blob = await res.blob();
      if (blob.size > 0 && blob.size <= 12 * 1024 * 1024 && /^image\/(jpeg|png|webp)$/.test(blob.type)) return new File([blob],"source",{type:blob.type});
    } catch { /* Retry only the original size of the same approved photo. */ }
  }
  throw Error("Bilden kunde inte hämtas.");
}

type Photo = {mime: string; data: string};
type Result = {url?: string; ok?: boolean};
export async function copyPhotos<T extends Product>(
  queue: Job<T>[], revision: number, prepare: (url:string)=>Promise<Photo>,
  request: (data:object)=>Promise<Result>, progress: (value:string)=>void
) {
  const skipped: string[] = [];
  let saved = 0;
  for (const {product, reference} of queue) {
    progress("Hämtar " + product.sku + " · " + saved + " av " + queue.length + " sparade");
    let photo: Photo;
    try { photo = await prepare(reference); }
    catch { skipped.push(product.sku); continue; }
    // Stop on ambiguous writes or a concurrent change. The caller reloads
    // authoritative state before another attempt. Never publish or replace.
    const {url} = await request({action:"upload",channel:"agility",mime:photo.mime,data:photo.data});
    if (!url || !/^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/authenticated\/am-products\/agility\/[a-f0-9-]{36}\.webp$/.test(url)) {
      throw Error("Bilduppladdningen kunde inte verifieras.");
    }
    const result = await request({action:"product",channel:"agility",revision:revision+saved,
      product:{...product,edit:true,active:false,images:[url]}});
    if (result.ok !== true) throw Error("Produkten kunde inte sparas.");
    saved++;
  }
  return {saved, skipped};
}

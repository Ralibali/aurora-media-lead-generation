import {describe, expect, it, vi} from "vitest";
import {photoQueue, supplierPhoto, copyPhotos} from "./wholesalePhotos";

const reference = "https://cdn.faire.com/fastly/" + "a".repeat(64) + ".jpeg?width=360";
const product = {sku:"AM-100", draftRef:"faire:example", images:[] as string[], active:false, stock:null, price_ore:19900};
const draft = {external_id:product.draftRef, metadata:{
  channel:"agility", review_ref:product.sku, publication_status:"draft_only", platform:"Faire",
  image_rights_confirmed:true, internal_image_reference:reference
}};
const sources = new Map([[draft.external_id,draft]]);
const job = {product, reference};
const prepare = async () => ({mime:"image/webp",data:"mock"});
const url = "https://example.supabase.co/storage/v1/object/authenticated/am-products/agility/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa.webp";
describe("AgilityManager image import",()=>{
  it("only queues matching hidden drafts with approved supplier hosts and no photos",()=>{
    expect(photoQueue("agility",[product],sources)).toEqual([job]);
    expect(photoQueue("odling",[product],sources)).toEqual([]);
    expect(photoQueue("agility",[{...product,active:true},{...product,images:[url]},{...product,sku:"other"}],sources)).toEqual([]);
    for(const patch of [{channel:"hons"},{image_rights_confirmed:false},{platform:"Ankorstore"},
      {publication_status:"published"},{internal_image_reference:reference.replace("faire.com","faire.com.example.com")},
      {internal_image_reference:reference+"&foo=bar"}]){
      expect(supplierPhoto({...draft,metadata:{...draft.metadata,...patch}})).toBe("");
    }
    expect(supplierPhoto({...draft,metadata:{...draft.metadata,platform:"Ankorstore",internal_image_reference:
      "https://img-cdn.ankorstore.com/api/ankordam/v1/resize/products/images/111111-aaaaaaaaaaaaaa.jpg?dpr=1&h=300&w=300&func=fit&force_format=webp"}})).toBeTruthy();
  });
  it("skips missing photos and advances revisions only for confirmed private writes",async()=>{
    const post=vi.fn(async (body:{action:string})=>body.action==="upload"?{url}:{ok:true});
    const second={...job,product:{...product,sku:"AM-200"}};
    const skip={...job,reference:"bad",product:{...product,sku:"AM-300"}};
    const result=await copyPhotos([job,skip,second],7,async ref=>{
      if(ref==="bad") throw Error("offline");
      return prepare();
    },post,vi.fn());
    expect(result).toEqual({saved:2,skipped:["AM-300"]});
    expect(post).toHaveBeenNthCalledWith(2,{action:"product",channel:"agility",revision:7,product:{...product,images:[url],edit:true}});
    expect(post).toHaveBeenNthCalledWith(4,expect.objectContaining({revision:8}));
    expect(product.images).toEqual([]);
  });
  it("stops on an invalid path or an uncertain write",async()=>{
    const wrong=vi.fn(async()=>({url:url.replace("/agility/","/hons/")}));
    await expect(copyPhotos([job],2,prepare,wrong,vi.fn())).rejects.toThrow();
    expect(wrong).toHaveBeenCalledTimes(1);
    const error=vi.fn().mockResolvedValueOnce({url}).mockRejectedValueOnce(Error("conflict"));
    await expect(copyPhotos([job,job],7,prepare,error,vi.fn())).rejects.toThrow("conflict");
    expect(error).toHaveBeenCalledTimes(2);
  });
});

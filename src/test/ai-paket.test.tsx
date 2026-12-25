import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { aiPackages, packagePrice } from "../../supabase/functions/_shared/aiPackages";
import { asRequest, chosenPackage, validReceipt } from "@/lib/aiPackageRequest";
import { AiPackagePanel } from "@/pages/admin/AiPackagePanel";
import { afterEach } from "vitest";

vi.mock("@/lib/adminClient", () => ({ adminFetch: vi.fn() }));
afterEach(cleanup);

function form() {
  const values = new FormData();
  values.set("name","Örjan Test");
  values.set("company","Exempel AB");
  values.set("email","order@example.test");
  values.set("consent","on");
  values.set("brief","Vi har en butik med en ny leverantör.");
  values.set("price","1");
  return values;
}
const product = chosenPackage("produkter-75")!;
const lead = { id:"00000000-0000-4000-8000-000000000001",source:"kontakt",paket:"AI-paket / produkter-75",email:"demo@example.test" };
describe("Paketförfrågan",()=>{
  it("håller kontakt och betalning isär",()=>{
    expect(validReceipt({ok:true})).toBe(false);
    expect(validReceipt({ok:true,leadId:"false"})).toBe(false);
    expect(validReceipt({ok:false,leadId:lead.id})).toBe(false);
    expect(validReceipt({ok:true,leadId:lead.id})).toBe(true);
    expect(chosenPackage("__proto__")).toBeUndefined();
  });
  it("bevarar valt paket vid dubblettkontroll och använder enbart katalogpris",()=>{
    const messages = aiPackages.map(p=>asRequest(p,form(),1000).message);
    expect(new Set(messages).size).toBe(13);
    const request = asRequest(product,form(),1000);
    expect(request.paket).toBe(lead.paket);
    expect(request.message).toContain("75 produkttexter · 2 990 kr exkl. moms");
    expect(request).not.toHaveProperty("price");
    expect(packagePrice(chosenPackage("automation")!)).toBe("4 900 kr i startavgift + 695 kr/mån");
    expect(packagePrice(chosenPackage("konkurrenter")!)).toBe("695 kr/mån");
    for(const item of aiPackages) {
      const row = form();
      row.set("brief","x".repeat(1200));
      const body = asRequest(item,row,1000);
      expect(body.message.length).toBeLessThan(2000);
      expect(body.leadLabel.length).toBeLessThan(160);
      expect(body.paket.length).toBeLessThan(60);
    }
  });
  it("stoppar tomt, överlångt, robotinmatning och saknat medgivande",()=>{
    for (const [field,value] of [["brief","  "],["brief","x".repeat(1201)],["website","bot"],["name","1"]]) {
      const data=form();data.set(field,value);
      expect(()=>asRequest(product,data,1000)).toThrow();
    }
    const data=form();data.delete("consent");
    expect(()=>asRequest(product,data,1000)).toThrow();
  });
  it("visar bara testkassan på en fiktiv engångsförfrågan",()=>{
    const {rerender}=render(<AiPackagePanel lead={lead}/>);
    expect(screen.getByText("Skapa testlänk")).toBeInTheDocument();
    rerender(<AiPackagePanel lead={{...lead,email:"demo@example.org"}}/>);
    expect(screen.queryByText("Skapa testlänk")).toBeNull();
    rerender(<AiPackagePanel lead={{...lead,paket:"AI-paket / konkurrenter"}}/>);
    expect(screen.queryByText("Skapa testlänk")).toBeNull();
    rerender(<AiPackagePanel lead={{...lead,source:"karta"}}/>);
    expect(screen.queryByText("Förbered leverans")).toBeNull();
  });
  it("kräver ny granskning efter varje ändring av en färdig rad",()=>{
    render(<AiPackagePanel lead={lead}/>);
    fireEvent.click(screen.getByText("Förbered leverans"));
    const edit = (index:number,value:string)=>fireEvent.change(screen.getAllByRole("textbox")[index],{target:{value}});
    const csv = "artikelnummer;underlag;titel;beskrivning;metatext\n001;Termos i stål;";
    edit(0,csv+";;");edit(1,csv+"Termos;En termos;Ståltermos");
    const approved=screen.getByRole("checkbox");
    const download=screen.getByText("Hämta granskad importfil");
    expect(download).toBeDisabled();
    fireEvent.click(approved);
    expect(download).toBeEnabled();
    edit(1,csv+"Ny termos;En termos;Ståltermos");
    expect(download).toBeDisabled();
    edit(1,csv.replace("001","002")+"Termos;En termos;Ståltermos");
    expect(approved).toBeDisabled();
  });
});

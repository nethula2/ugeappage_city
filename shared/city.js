const sides=[
'Launch Gate|Thanamalwila|City Fund|Siyambalanduwa|Income Tax|Polgahawela Railway Station|Buttala|Signal|Wellawaya|Mahiyanganaya',
'Customs Hall|Monaragala|Ceylon Electricity Board|Polonnaruwa|Badulla|Kandy Railway Station|Ratnapura|City Fund|Dambulla|Anuradhapura',
'Rest Plaza|Matara|Signal|Jaffna|Trincomalee|Maradana Railway Station|Kurunegala|Negombo|National Water Supply & Drainage Board|Nuwara Eliya',
'Inspection|Galle|Kandy|City Fund|Sri Jayawardenepura Kotte|Colombo Fort Railway Station|Signal|Colombo|Luxury Tax|Colombo Port City']
const values=[2000,500,0,500,2000,2000,800,0,800,1000,0,1200,1500,1200,1500,2000,1800,0,1800,2000,0,2500,0,2500,3000,2000,3500,3500,1500,4000,500,5000,5000,0,6000,2000,0,8000,1000,10000]

export const districts=['Kite','Cloud','Rose','Ember','Ruby','Sun','Canopy','Crown','Rail','Grid']
export const tiles=sides.join('|').split('|').map((name,id)=>{
 const j=id%10,k=Math.floor(id/10),rail=j===5,grid=id===12||id===28
 const type=[2,7,17,22,33,36].includes(id)?'event':id===4||id===38?'tax':id===30?'penalty':j===0?'bonus':'property'
 const d=rail?8:grid?9:k*2+(j>=6?1:0),price=values[id]
 const a=k*Math.PI/2,u=j?(5-j)*330/9:193.5
 return {id,name,type,district:districts[d],price,rentLevels:[price/5,price/2,price,Math.round(price*1.5),price*2,price*3],upgradeCost:price/2,position:[u*Math.cos(a)-193.5*Math.sin(a),u*Math.sin(a)+193.5*Math.cos(a)],modelKey:rail?'rail':grid?'grid':type}
})
export const rent=a=>{
  if(a.mortgaged)return 0
  const t=tiles[a.tileId]
  if(a.buildingLevel<t.rentLevels.length)return t.rentLevels[a.buildingLevel]
  return t.rentLevels[5]+(a.buildingLevel-5)*t.price
}
export function worth(g,p){
  const propVal=g.properties.reduce((s,a)=>{
    const base=tiles[a.tileId].price*(a.mortgaged?.5:1)+tiles[a.tileId].upgradeCost*a.buildingLevel
    if(a.ownerId===p.id&&a.coOwnerId)return s+Math.floor(base/2)
    if(a.ownerId===p.id)return s+base
    if(a.coOwnerId===p.id)return s+Math.floor(base/2)
    return s
  },0)
  const depVal=(g.deposits||[]).filter(d=>d.playerId===p.id).reduce((s,d)=>s+d.principal,0)
  const invVal=(g.investments||[]).filter(v=>v.playerId===p.id).reduce((s,v)=>s+v.amount,0)
  return p.balance+propVal+depVal+invVal-(p.loan||0)-(p.emergencyLoan||0)
}


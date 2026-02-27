import { LightningElement, track } from 'lwc';

const BASE = {
    id: 'base', label: 'Base Case', color: 'blue',
    beginningArr: 500000, newLogos: 40, acv: 25000, churnRate: 8,
    expansionRate: 10, numAEs: 4, aeCost: 120000, otherOpex: 200000, cogsPercent: 25
};

const DEFAULTS = [
    { ...BASE },
    { ...BASE, id:'upside',   label:'Upside',   color:'green',  newLogos:55, acv:28000, churnRate:5,  expansionRate:15, cogsPercent:23 },
    { ...BASE, id:'downside', label:'Downside', color:'red',    newLogos:28, acv:22000, churnRate:14, expansionRate:5,  cogsPercent:28 }
];

function compute(sc) {
    const newArr       = sc.newLogos * sc.acv;
    const churnedArr   = sc.beginningArr * (sc.churnRate / 100);
    const expansionArr = sc.beginningArr * (sc.expansionRate / 100);
    const endingArr    = sc.beginningArr + newArr - churnedArr + expansionArr;
    const revenue      = (sc.beginningArr + endingArr) / 2;
    const cogs         = revenue * (sc.cogsPercent / 100);
    const grossProfit  = revenue - cogs;
    const salesCost    = sc.numAEs * sc.aeCost;
    const ebitda       = grossProfit - salesCost - sc.otherOpex;
    const netArr       = newArr + expansionArr - churnedArr;
    const nrrPct       = ((expansionArr - churnedArr + sc.beginningArr) / sc.beginningArr) * 100;
    const magicNumber  = salesCost > 0 ? netArr / salesCost : 0;
    const netNewRevenue= newArr * (1 - sc.cogsPercent/100);
    const cacPayback   = netNewRevenue > 0 ? salesCost / netNewRevenue : 0;
    return { newArr, churnedArr, expansionArr, endingArr, revenue, cogs, grossProfit, salesCost, ebitda, netArr, nrrPct, magicNumber, cacPayback };
}

function cur(n)  { return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n); }
function pct(n)  { return n.toFixed(1)+'%'; }
function ratio(n){ return n.toFixed(2)+'x'; }
function fmt(n,s){ return s==='currency'?cur(n):s==='percent'?pct(n):s==='ratio'?ratio(n):String(n); }

export default class WhatIfScenario extends LightningElement {
    @track _scenarios = JSON.parse(JSON.stringify(DEFAULTS));
    @track activeId   = 'base';
    _counter = 4;

    get activeScenario() { return this._scenarios.find(s=>s.id===this.activeId)||this._scenarios[0]; }
    get activeF()        { return compute(this.activeScenario); }

    get scenarios() {
        return this._scenarios.map(s=>({
            ...s,
            tabClass:`scenario-tab scenario-tab--${s.color}${s.id===this.activeId?' scenario-tab--active':''}`
        }));
    }

    get kpiCards() {
        const f=this.activeF, base=compute(DEFAULTS[0]), isBase=this.activeId==='base';
        const d=(a,b,style)=>isBase?'Baseline':((a-b>=0?'▲ ':'▼ ')+fmt(Math.abs(a-b),style)+' vs Base');
        return [
            {label:'Ending ARR',           value:cur(f.endingArr),        delta:d(f.endingArr,base.endingArr,'currency'),   cardClass:`kpi-card ${f.endingArr>=base.endingArr?'kpi-card--positive':'kpi-card--negative'}`},
            {label:'EBITDA',               value:cur(f.ebitda),           delta:d(f.ebitda,base.ebitda,'currency'),         cardClass:`kpi-card ${f.ebitda>=0?'kpi-card--positive':'kpi-card--negative'}`},
            {label:'Net Revenue Retention',value:pct(f.nrrPct),           delta:d(f.nrrPct,base.nrrPct,'percent'),          cardClass:`kpi-card ${f.nrrPct>=100?'kpi-card--positive':'kpi-card--neutral'}`},
            {label:'CAC Payback (months)', value:(f.cacPayback*12).toFixed(1)+' mo', delta:'',                              cardClass:`kpi-card ${f.cacPayback<=1.5?'kpi-card--positive':'kpi-card--neutral'}`}
        ];
    }

    get incomeStatement() {
        const f=this.activeF, sc=this.activeScenario;
        return [
            {label:'Revenue (Avg ARR)',             displayValue:cur(f.revenue),          rowClass:'is-row'},
            {label:'  Cost of Goods Sold',          displayValue:`(${cur(f.cogs)})`,      rowClass:'is-row is-indent'},
            {label:'Gross Profit',                  displayValue:cur(f.grossProfit),       rowClass:'is-row is-subtotal'},
            {label:'  Sales & Marketing (AE Cost)', displayValue:`(${cur(f.salesCost)})`, rowClass:'is-row is-indent'},
            {label:'  Other OpEx',                  displayValue:`(${cur(sc.otherOpex)})`,rowClass:'is-row is-indent'},
            {label:'EBITDA',                        displayValue:cur(f.ebitda),            rowClass:`is-row is-total ${f.ebitda>=0?'is-positive':'is-negative'}`}
        ];
    }

    get comparisonRows() {
        const metrics=[
            {label:'New ARR',      key:'newArr',      style:'currency',hib:true },
            {label:'Churned ARR',  key:'churnedArr',  style:'currency',hib:false},
            {label:'Net ARR',      key:'netArr',      style:'currency',hib:true },
            {label:'Ending ARR',   key:'endingArr',   style:'currency',hib:true },
            {label:'Gross Profit', key:'grossProfit', style:'currency',hib:true },
            {label:'EBITDA',       key:'ebitda',      style:'currency',hib:true },
            {label:'NRR %',        key:'nrrPct',      style:'percent', hib:true },
            {label:'Magic Number', key:'magicNumber', style:'ratio',   hib:true }
        ];
        const allF=this._scenarios.map(s=>({id:s.id,...compute(s)}));
        return metrics.map(m=>{
            const vals=allF.map(f=>f[m.key]);
            const best=m.hib?Math.max(...vals):Math.min(...vals);
            const worst=m.hib?Math.min(...vals):Math.max(...vals);
            return {
                label:m.label,
                values:allF.map(f=>({
                    id:f.id,
                    display:fmt(f[m.key],m.style),
                    cellClass:f[m.key]===best?'cell-best':f[m.key]===worst?'cell-worst':'cell-neutral'
                }))
            };
        });
    }

    get triggers() {
        const f=this.activeF, sc=this.activeScenario;
        return [
            {metric:'Churn Rate',           status:sc.churnRate<=8?`✅ Safe — ${sc.churnRate}%`:`🚨 Breached — ${sc.churnRate}%`,           action:sc.churnRate>8?'Launch CS review; freeze hiring until churn < 8%.':'No action needed.',                    cardClass:`trigger-card ${sc.churnRate<=8?'trigger-safe':'trigger-danger'}`},
            {metric:'EBITDA',               status:f.ebitda>=0?`✅ Profitable — ${cur(f.ebitda)}`:`🚨 Loss — ${cur(f.ebitda)}`,              action:f.ebitda<0?'Reduce OpEx 15%; pause discretionary spend; revisit pricing.':'No action needed.',             cardClass:`trigger-card ${f.ebitda>=0?'trigger-safe':'trigger-danger'}`},
            {metric:'Net Revenue Retention',status:f.nrrPct>=100?`✅ NRR: ${pct(f.nrrPct)}`:`⚠️ NRR: ${pct(f.nrrPct)}`,                    action:f.nrrPct<100?'Increase expansion motion; review upsell plays and QBR cadence.':'Maintain expansion programs.', cardClass:`trigger-card ${f.nrrPct>=100?'trigger-safe':'trigger-warning'}`}
        ];
    }

    handleScenarioSelect(event) { this.activeId=event.currentTarget.dataset.id; }

    handleDriverChange(event) {
        const field=event.target.dataset.field, value=parseFloat(event.target.value)||0;
        this._scenarios=this._scenarios.map(s=>s.id===this.activeId?{...s,[field]:value}:s);
    }

    handleAddScenario() {
        const colors=['purple','orange','teal'];
        const id=`custom_${this._counter}`, color=colors[this._counter%colors.length];
        this._scenarios=[...this._scenarios,{...JSON.parse(JSON.stringify(DEFAULTS[0])),id,label:`Custom ${this._counter-3}`,color}];
        this.activeId=id;
        this._counter++;
    }
}
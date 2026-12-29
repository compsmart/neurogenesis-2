'use strict';
const $=id=>document.getElementById(id);
let previous;
$('sample').onclick=async()=>{
  $('sample').disabled=true;
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!/^https?:\/\//i.test(tab.url||''))throw Error('Open a regular public HTTP or HTTPS page.');
    const [entry]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:visibleRegions});
    if(!entry?.result)throw Error('Could not read this view. Try a public page without any forms.');
    const shot=await chrome.tabs.captureVisibleTab(tab.windowId,{format:'jpeg',quality:90});
    const [after]=await chrome.tabs.query({active:true,currentWindow:true});
    if(after?.id!==tab.id||after.url!==tab.url)throw Error('The tab changed. Please try again.');
    if(previous)URL.revokeObjectURL(previous);
    const doc={...entry.result,shot};
    $('preview').src=shot;$('preview').hidden=false;
    $('save').href=previous=URL.createObjectURL(new Blob([JSON.stringify(doc)],{type:'application/json'}));
    $('save').hidden=false;
    $('status').textContent=doc.regions.length+' regions. Save and drop the .ngpage file into the lab.';
  }catch(e){$('status').textContent=e.message;}
  finally{$('sample').disabled=false;}
};

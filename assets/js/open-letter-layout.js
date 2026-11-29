export const SIGNATURE_FIRST_PAGE_INDEX=1;
export const SIGNATURE_ROWS_PER_PAGE=26;
export const SIGNATURE_COLUMNS=2;
export const SIGNATURES_PER_PAGE=SIGNATURE_ROWS_PER_PAGE*SIGNATURE_COLUMNS;

export function signatureSlot(index){
 if(!Number.isInteger(index)||index<0)throw new TypeError("Signature index must be a non-negative integer");
 const withinPage=index%SIGNATURES_PER_PAGE;
 return {
  pageIndex:SIGNATURE_FIRST_PAGE_INDEX+Math.floor(index/SIGNATURES_PER_PAGE),
  row:Math.floor(withinPage/SIGNATURE_COLUMNS),
  column:withinPage%SIGNATURE_COLUMNS
 };
}

export function requiredPageCount(templatePageCount,signatureCount){
 if(!Number.isInteger(templatePageCount)||templatePageCount<2)throw new TypeError("Template must contain at least two pages");
 if(!Number.isInteger(signatureCount)||signatureCount<0)throw new TypeError("Signature count must be a non-negative integer");
 const existingSignaturePages=templatePageCount-SIGNATURE_FIRST_PAGE_INDEX;
 const requiredSignaturePages=signatureCount?Math.ceil(signatureCount/SIGNATURES_PER_PAGE):0;
 return templatePageCount+Math.max(0,requiredSignaturePages-existingSignaturePages);
}

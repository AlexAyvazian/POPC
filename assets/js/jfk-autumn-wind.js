(()=>{"use strict";
const layer=document.querySelector(".jfk-autumn-wind");
if(!layer||matchMedia("(prefers-reduced-motion: reduce)").matches)return;

const rand=(a,b)=>a+Math.random()*(b-a);
const colors=["#c97820","#d99b2b","#b85d22","#e2b14a","#9d6728","#cf8731"];
const count=innerWidth<700?12:24;

for(let i=0;i<count;i++){
  const leaf=document.createElement("i");
  leaf.className="jfk-autumn-leaf";
  const vars={
    "--start-x":rand(62,96)+"%",
    "--start-y":rand(7,72)+"%",
    "--size":rand(7,15)+"px",
    "--duration":rand(7,13)+"s",
    "--delay":(-rand(0,14))+"s",
    "--leaf-color":colors[i%colors.length],
    "--r0":rand(-40,40)+"deg",
    "--x1":rand(-30,34)+"px",
    "--y1":rand(-38,4)+"px",
    "--x2":rand(-82,14)+"px",
    "--y2":rand(-8,38)+"px",
    "--x3":rand(-58,30)+"px",
    "--y3":rand(28,82)+"px",
    "--x4":rand(-145,-42)+"px",
    "--y4":rand(78,165)+"px"
  };
  for(const [name,value] of Object.entries(vars))leaf.style.setProperty(name,value);
  layer.append(leaf);
}
})();
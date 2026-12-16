// Gerado por ferramentas/montar-pages.js. Não edite aqui: mude src/ e rode "npm run pages".
// Inclui sql.js 1.13.0 (MIT) e @noble/hashes 1.8.0 (MIT). Licenças em ferramentas/pages/bibliotecas.

// We are modularizing this manually because the current modularize setting in Emscripten has some issues:
// https://github.com/kripken/emscripten/issues/5820
// In addition, When you use emcc's modularization, it still expects to export a global object called `Module`,
// which is able to be used/called before the WASM is loaded.
// The modularization below exports a promise that loads and resolves to the actual sql.js module.
// That way, this module can't be used before the WASM is finished loading.

// We are going to define a function that a user will call to start loading initializing our Sql.js library
// However, that function might be called multiple times, and on subsequent calls, we don't actually want it to instantiate a new instance of the Module
// Instead, we want to return the previously loaded module

// TODO: Make this not declare a global if used in the browser
var initSqlJsPromise = undefined;

var initSqlJs = function (moduleConfig) {

    if (initSqlJsPromise){
      return initSqlJsPromise;
    }
    // If we're here, we've never called this function before
    initSqlJsPromise = new Promise(function (resolveModule, reject) {

        // We are modularizing this manually because the current modularize setting in Emscripten has some issues:
        // https://github.com/kripken/emscripten/issues/5820

        // The way to affect the loading of emcc compiled modules is to create a variable called `Module` and add
        // properties to it, like `preRun`, `postRun`, etc
        // We are using that to get notified when the WASM has finished loading.
        // Only then will we return our promise

        // If they passed in a moduleConfig object, use that
        // Otherwise, initialize Module to the empty object
        var Module = typeof moduleConfig !== 'undefined' ? moduleConfig : {};

        // EMCC only allows for a single onAbort function (not an array of functions)
        // So if the user defined their own onAbort function, we remember it and call it
        var originalOnAbortFunction = Module['onAbort'];
        Module['onAbort'] = function (errorThatCausedAbort) {
            reject(new Error(errorThatCausedAbort));
            if (originalOnAbortFunction){
              originalOnAbortFunction(errorThatCausedAbort);
            }
        };

        Module['postRun'] = Module['postRun'] || [];
        Module['postRun'].push(function () {
            // When Emscripted calls postRun, this promise resolves with the built Module
            resolveModule(Module);
        });

        // There is a section of code in the emcc-generated code below that looks like this:
        // (Note that this is lowercase `module`)
        // if (typeof module !== 'undefined') {
        //     module['exports'] = Module;
        // }
        // When that runs, it's going to overwrite our own modularization export efforts in shell-post.js!
        // The only way to tell emcc not to emit it is to pass the MODULARIZE=1 or MODULARIZE_INSTANCE=1 flags,
        // but that carries with it additional unnecessary baggage/bugs we don't want either.
        // So, we have three options:
        // 1) We undefine `module`
        // 2) We remember what `module['exports']` was at the beginning of this function and we restore it later
        // 3) We write a script to remove those lines of code as part of the Make process.
        //
        // Since those are the only lines of code that care about module, we will undefine it. It's the most straightforward
        // of the options, and has the side effect of reducing emcc's efforts to modify the module if its output were to change in the future.
        // That's a nice side effect since we're handling the modularization efforts ourselves
        module = undefined;

        // The emcc-generated code and shell-post.js code goes below,
        // meaning that all of it runs inside of this promise. If anything throws an exception, our promise will abort
var f;f||=typeof Module != 'undefined' ? Module : {};var aa="object"==typeof window,ba="undefined"!=typeof WorkerGlobalScope,ca="object"==typeof process&&"object"==typeof process.versions&&"string"==typeof process.versions.node&&"renderer"!=process.type;"use strict";
f.onRuntimeInitialized=function(){function a(g,l){switch(typeof l){case "boolean":dc(g,l?1:0);break;case "number":ec(g,l);break;case "string":fc(g,l,-1,-1);break;case "object":if(null===l)lb(g);else if(null!=l.length){var n=da(l,ea);gc(g,n,l.length,-1);fa(n)}else va(g,"Wrong API use : tried to return a value of an unknown type ("+l+").",-1);break;default:lb(g)}}function b(g,l){for(var n=[],r=0;r<g;r+=1){var t=m(l+4*r,"i32"),y=hc(t);if(1===y||2===y)t=ic(t);else if(3===y)t=jc(t);else if(4===y){y=t;
t=kc(y);y=lc(y);for(var L=new Uint8Array(t),J=0;J<t;J+=1)L[J]=p[y+J];t=L}else t=null;n.push(t)}return n}function c(g,l){this.Qa=g;this.db=l;this.Oa=1;this.lb=[]}function d(g,l){this.db=l;l=ha(g)+1;this.eb=ia(l);if(null===this.eb)throw Error("Unable to allocate memory for the SQL string");u(g,x,this.eb,l);this.kb=this.eb;this.Za=this.pb=null}function e(g){this.filename="dbfile_"+(4294967295*Math.random()>>>0);if(null!=g){var l=this.filename,n="/",r=l;n&&(n="string"==typeof n?n:ja(n),r=l?ka(n+"/"+l):
n);l=la(!0,!0);r=ma(r,l);if(g){if("string"==typeof g){n=Array(g.length);for(var t=0,y=g.length;t<y;++t)n[t]=g.charCodeAt(t);g=n}na(r,l|146);n=oa(r,577);pa(n,g,0,g.length,0);qa(n);na(r,l)}}this.handleError(q(this.filename,h));this.db=m(h,"i32");ob(this.db);this.fb={};this.Sa={}}var h=z(4),k=f.cwrap,q=k("sqlite3_open","number",["string","number"]),w=k("sqlite3_close_v2","number",["number"]),v=k("sqlite3_exec","number",["number","string","number","number","number"]),C=k("sqlite3_changes","number",["number"]),
G=k("sqlite3_prepare_v2","number",["number","string","number","number","number"]),pb=k("sqlite3_sql","string",["number"]),nc=k("sqlite3_normalized_sql","string",["number"]),qb=k("sqlite3_prepare_v2","number",["number","number","number","number","number"]),oc=k("sqlite3_bind_text","number",["number","number","number","number","number"]),rb=k("sqlite3_bind_blob","number",["number","number","number","number","number"]),pc=k("sqlite3_bind_double","number",["number","number","number"]),qc=k("sqlite3_bind_int",
"number",["number","number","number"]),rc=k("sqlite3_bind_parameter_index","number",["number","string"]),sc=k("sqlite3_step","number",["number"]),tc=k("sqlite3_errmsg","string",["number"]),uc=k("sqlite3_column_count","number",["number"]),vc=k("sqlite3_data_count","number",["number"]),wc=k("sqlite3_column_double","number",["number","number"]),sb=k("sqlite3_column_text","string",["number","number"]),xc=k("sqlite3_column_blob","number",["number","number"]),yc=k("sqlite3_column_bytes","number",["number",
"number"]),zc=k("sqlite3_column_type","number",["number","number"]),Ac=k("sqlite3_column_name","string",["number","number"]),Bc=k("sqlite3_reset","number",["number"]),Cc=k("sqlite3_clear_bindings","number",["number"]),Dc=k("sqlite3_finalize","number",["number"]),tb=k("sqlite3_create_function_v2","number","number string number number number number number number number".split(" ")),hc=k("sqlite3_value_type","number",["number"]),kc=k("sqlite3_value_bytes","number",["number"]),jc=k("sqlite3_value_text",
"string",["number"]),lc=k("sqlite3_value_blob","number",["number"]),ic=k("sqlite3_value_double","number",["number"]),ec=k("sqlite3_result_double","",["number","number"]),lb=k("sqlite3_result_null","",["number"]),fc=k("sqlite3_result_text","",["number","string","number","number"]),gc=k("sqlite3_result_blob","",["number","number","number","number"]),dc=k("sqlite3_result_int","",["number","number"]),va=k("sqlite3_result_error","",["number","string","number"]),ub=k("sqlite3_aggregate_context","number",
["number","number"]),ob=k("RegisterExtensionFunctions","number",["number"]),vb=k("sqlite3_update_hook","number",["number","number","number"]);c.prototype.bind=function(g){if(!this.Qa)throw"Statement closed";this.reset();return Array.isArray(g)?this.Cb(g):null!=g&&"object"===typeof g?this.Db(g):!0};c.prototype.step=function(){if(!this.Qa)throw"Statement closed";this.Oa=1;var g=sc(this.Qa);switch(g){case 100:return!0;case 101:return!1;default:throw this.db.handleError(g);}};c.prototype.wb=function(g){null==
g&&(g=this.Oa,this.Oa+=1);return wc(this.Qa,g)};c.prototype.Gb=function(g){null==g&&(g=this.Oa,this.Oa+=1);g=sb(this.Qa,g);if("function"!==typeof BigInt)throw Error("BigInt is not supported");return BigInt(g)};c.prototype.Hb=function(g){null==g&&(g=this.Oa,this.Oa+=1);return sb(this.Qa,g)};c.prototype.getBlob=function(g){null==g&&(g=this.Oa,this.Oa+=1);var l=yc(this.Qa,g);g=xc(this.Qa,g);for(var n=new Uint8Array(l),r=0;r<l;r+=1)n[r]=p[g+r];return n};c.prototype.get=function(g,l){l=l||{};null!=g&&
this.bind(g)&&this.step();g=[];for(var n=vc(this.Qa),r=0;r<n;r+=1)switch(zc(this.Qa,r)){case 1:var t=l.useBigInt?this.Gb(r):this.wb(r);g.push(t);break;case 2:g.push(this.wb(r));break;case 3:g.push(this.Hb(r));break;case 4:g.push(this.getBlob(r));break;default:g.push(null)}return g};c.prototype.getColumnNames=function(){for(var g=[],l=uc(this.Qa),n=0;n<l;n+=1)g.push(Ac(this.Qa,n));return g};c.prototype.getAsObject=function(g,l){g=this.get(g,l);l=this.getColumnNames();for(var n={},r=0;r<l.length;r+=
1)n[l[r]]=g[r];return n};c.prototype.getSQL=function(){return pb(this.Qa)};c.prototype.getNormalizedSQL=function(){return nc(this.Qa)};c.prototype.run=function(g){null!=g&&this.bind(g);this.step();return this.reset()};c.prototype.sb=function(g,l){null==l&&(l=this.Oa,this.Oa+=1);g=ra(g);var n=da(g,ea);this.lb.push(n);this.db.handleError(oc(this.Qa,l,n,g.length-1,0))};c.prototype.Bb=function(g,l){null==l&&(l=this.Oa,this.Oa+=1);var n=da(g,ea);this.lb.push(n);this.db.handleError(rb(this.Qa,l,n,g.length,
0))};c.prototype.rb=function(g,l){null==l&&(l=this.Oa,this.Oa+=1);this.db.handleError((g===(g|0)?qc:pc)(this.Qa,l,g))};c.prototype.Eb=function(g){null==g&&(g=this.Oa,this.Oa+=1);rb(this.Qa,g,0,0,0)};c.prototype.tb=function(g,l){null==l&&(l=this.Oa,this.Oa+=1);switch(typeof g){case "string":this.sb(g,l);return;case "number":this.rb(g,l);return;case "bigint":this.sb(g.toString(),l);return;case "boolean":this.rb(g+0,l);return;case "object":if(null===g){this.Eb(l);return}if(null!=g.length){this.Bb(g,
l);return}}throw"Wrong API use : tried to bind a value of an unknown type ("+g+").";};c.prototype.Db=function(g){var l=this;Object.keys(g).forEach(function(n){var r=rc(l.Qa,n);0!==r&&l.tb(g[n],r)});return!0};c.prototype.Cb=function(g){for(var l=0;l<g.length;l+=1)this.tb(g[l],l+1);return!0};c.prototype.reset=function(){this.freemem();return 0===Cc(this.Qa)&&0===Bc(this.Qa)};c.prototype.freemem=function(){for(var g;void 0!==(g=this.lb.pop());)fa(g)};c.prototype.free=function(){this.freemem();var g=
0===Dc(this.Qa);delete this.db.fb[this.Qa];this.Qa=0;return g};d.prototype.next=function(){if(null===this.eb)return{done:!0};null!==this.Za&&(this.Za.free(),this.Za=null);if(!this.db.db)throw this.mb(),Error("Database closed");var g=sa(),l=z(4);ta(h);ta(l);try{this.db.handleError(qb(this.db.db,this.kb,-1,h,l));this.kb=m(l,"i32");var n=m(h,"i32");if(0===n)return this.mb(),{done:!0};this.Za=new c(n,this.db);this.db.fb[n]=this.Za;return{value:this.Za,done:!1}}catch(r){throw this.pb=ua(this.kb),this.mb(),
r;}finally{wa(g)}};d.prototype.mb=function(){fa(this.eb);this.eb=null};d.prototype.getRemainingSQL=function(){return null!==this.pb?this.pb:ua(this.kb)};"function"===typeof Symbol&&"symbol"===typeof Symbol.iterator&&(d.prototype[Symbol.iterator]=function(){return this});e.prototype.run=function(g,l){if(!this.db)throw"Database closed";if(l){g=this.prepare(g,l);try{g.step()}finally{g.free()}}else this.handleError(v(this.db,g,0,0,h));return this};e.prototype.exec=function(g,l,n){if(!this.db)throw"Database closed";
var r=sa(),t=null;try{var y=xa(g),L=z(4);for(g=[];0!==m(y,"i8");){ta(h);ta(L);this.handleError(qb(this.db,y,-1,h,L));var J=m(h,"i32");y=m(L,"i32");if(0!==J){var I=null;t=new c(J,this);for(null!=l&&t.bind(l);t.step();)null===I&&(I={columns:t.getColumnNames(),values:[]},g.push(I)),I.values.push(t.get(null,n));t.free()}}return g}catch(M){throw t&&t.free(),M;}finally{wa(r)}};e.prototype.each=function(g,l,n,r,t){"function"===typeof l&&(r=n,n=l,l=void 0);g=this.prepare(g,l);try{for(;g.step();)n(g.getAsObject(null,
t))}finally{g.free()}if("function"===typeof r)return r()};e.prototype.prepare=function(g,l){ta(h);this.handleError(G(this.db,g,-1,h,0));g=m(h,"i32");if(0===g)throw"Nothing to prepare";var n=new c(g,this);null!=l&&n.bind(l);return this.fb[g]=n};e.prototype.iterateStatements=function(g){return new d(g,this)};e.prototype["export"]=function(){Object.values(this.fb).forEach(function(l){l.free()});Object.values(this.Sa).forEach(A);this.Sa={};this.handleError(w(this.db));var g=ya(this.filename);this.handleError(q(this.filename,
h));this.db=m(h,"i32");ob(this.db);return g};e.prototype.close=function(){null!==this.db&&(Object.values(this.fb).forEach(function(g){g.free()}),Object.values(this.Sa).forEach(A),this.Sa={},this.Ya&&(A(this.Ya),this.Ya=void 0),this.handleError(w(this.db)),za("/"+this.filename),this.db=null)};e.prototype.handleError=function(g){if(0===g)return null;g=tc(this.db);throw Error(g);};e.prototype.getRowsModified=function(){return C(this.db)};e.prototype.create_function=function(g,l){Object.prototype.hasOwnProperty.call(this.Sa,
g)&&(A(this.Sa[g]),delete this.Sa[g]);var n=Aa(function(r,t,y){t=b(t,y);try{var L=l.apply(null,t)}catch(J){va(r,J,-1);return}a(r,L)},"viii");this.Sa[g]=n;this.handleError(tb(this.db,g,l.length,1,0,n,0,0,0));return this};e.prototype.create_aggregate=function(g,l){var n=l.init||function(){return null},r=l.finalize||function(I){return I},t=l.step;if(!t)throw"An aggregate function must have a step function in "+g;var y={};Object.hasOwnProperty.call(this.Sa,g)&&(A(this.Sa[g]),delete this.Sa[g]);l=g+"__finalize";
Object.hasOwnProperty.call(this.Sa,l)&&(A(this.Sa[l]),delete this.Sa[l]);var L=Aa(function(I,M,Ra){var X=ub(I,1);Object.hasOwnProperty.call(y,X)||(y[X]=n());M=b(M,Ra);M=[y[X]].concat(M);try{y[X]=t.apply(null,M)}catch(Fc){delete y[X],va(I,Fc,-1)}},"viii"),J=Aa(function(I){var M=ub(I,1);try{var Ra=r(y[M])}catch(X){delete y[M];va(I,X,-1);return}a(I,Ra);delete y[M]},"vi");this.Sa[g]=L;this.Sa[l]=J;this.handleError(tb(this.db,g,t.length-1,1,0,0,L,J,0));return this};e.prototype.updateHook=function(g){this.Ya&&
(vb(this.db,0,0),A(this.Ya),this.Ya=void 0);g&&(this.Ya=Aa(function(l,n,r,t,y){switch(n){case 18:l="insert";break;case 23:l="update";break;case 9:l="delete";break;default:throw"unknown operationCode in updateHook callback: "+n;}r=r?B(x,r):"";t=t?B(x,t):"";if(y>Number.MAX_SAFE_INTEGER)throw"rowId too big to fit inside a Number";g(l,r,t,Number(y))},"viiiij"),vb(this.db,this.Ya,0))};f.Database=e};var Ba={...f},Ca="./this.program",Da=(a,b)=>{throw b;},D="",Ea,Fa;
if(ca){var fs=require("fs");require("path");D=__dirname+"/";Fa=a=>{a=Ga(a)?new URL(a):a;return fs.readFileSync(a)};Ea=async a=>{a=Ga(a)?new URL(a):a;return fs.readFileSync(a,void 0)};!f.thisProgram&&1<process.argv.length&&(Ca=process.argv[1].replace(/\\/g,"/"));process.argv.slice(2);"undefined"!=typeof module&&(module.exports=f);Da=(a,b)=>{process.exitCode=a;throw b;}}else if(aa||ba)ba?D=self.location.href:"undefined"!=typeof document&&document.currentScript&&(D=document.currentScript.src),D=D.startsWith("blob:")?
"":D.slice(0,D.replace(/[?#].*/,"").lastIndexOf("/")+1),ba&&(Fa=a=>{var b=new XMLHttpRequest;b.open("GET",a,!1);b.responseType="arraybuffer";b.send(null);return new Uint8Array(b.response)}),Ea=async a=>{if(Ga(a))return new Promise((c,d)=>{var e=new XMLHttpRequest;e.open("GET",a,!0);e.responseType="arraybuffer";e.onload=()=>{200==e.status||0==e.status&&e.response?c(e.response):d(e.status)};e.onerror=d;e.send(null)});var b=await fetch(a,{credentials:"same-origin"});if(b.ok)return b.arrayBuffer();throw Error(b.status+
" : "+b.url);};var Ha=f.print||console.log.bind(console),Ia=f.printErr||console.error.bind(console);Object.assign(f,Ba);Ba=null;f.thisProgram&&(Ca=f.thisProgram);var Ja=f.wasmBinary,Ka,La=!1,Ma,p,x,Na,E,F,Oa,H,Pa,Ga=a=>a.startsWith("file://");
function Qa(){var a=Ka.buffer;f.HEAP8=p=new Int8Array(a);f.HEAP16=Na=new Int16Array(a);f.HEAPU8=x=new Uint8Array(a);f.HEAPU16=new Uint16Array(a);f.HEAP32=E=new Int32Array(a);f.HEAPU32=F=new Uint32Array(a);f.HEAPF32=Oa=new Float32Array(a);f.HEAPF64=Pa=new Float64Array(a);f.HEAP64=H=new BigInt64Array(a);f.HEAPU64=new BigUint64Array(a)}var K=0,Sa=null;function Ta(a){f.onAbort?.(a);a="Aborted("+a+")";Ia(a);La=!0;throw new WebAssembly.RuntimeError(a+". Build with -sASSERTIONS for more info.");}var Ua;
async function Va(a){if(!Ja)try{var b=await Ea(a);return new Uint8Array(b)}catch{}if(a==Ua&&Ja)a=new Uint8Array(Ja);else if(Fa)a=Fa(a);else throw"both async and sync fetching of the wasm failed";return a}async function Wa(a,b){try{var c=await Va(a);return await WebAssembly.instantiate(c,b)}catch(d){Ia(`failed to asynchronously prepare wasm: ${d}`),Ta(d)}}
async function Xa(a){var b=Ua;if(!Ja&&"function"==typeof WebAssembly.instantiateStreaming&&!Ga(b)&&!ca)try{var c=fetch(b,{credentials:"same-origin"});return await WebAssembly.instantiateStreaming(c,a)}catch(d){Ia(`wasm streaming compile failed: ${d}`),Ia("falling back to ArrayBuffer instantiation")}return Wa(b,a)}class Ya{name="ExitStatus";constructor(a){this.message=`Program terminated with exit(${a})`;this.status=a}}
var Za=a=>{for(;0<a.length;)a.shift()(f)},$a=[],ab=[],bb=()=>{var a=f.preRun.shift();ab.unshift(a)};function m(a,b="i8"){b.endsWith("*")&&(b="*");switch(b){case "i1":return p[a];case "i8":return p[a];case "i16":return Na[a>>1];case "i32":return E[a>>2];case "i64":return H[a>>3];case "float":return Oa[a>>2];case "double":return Pa[a>>3];case "*":return F[a>>2];default:Ta(`invalid type for getValue: ${b}`)}}var cb=f.noExitRuntime||!0;
function ta(a){var b="i32";b.endsWith("*")&&(b="*");switch(b){case "i1":p[a]=0;break;case "i8":p[a]=0;break;case "i16":Na[a>>1]=0;break;case "i32":E[a>>2]=0;break;case "i64":H[a>>3]=BigInt(0);break;case "float":Oa[a>>2]=0;break;case "double":Pa[a>>3]=0;break;case "*":F[a>>2]=0;break;default:Ta(`invalid type for setValue: ${b}`)}}
var db="undefined"!=typeof TextDecoder?new TextDecoder:void 0,B=(a,b=0,c=NaN)=>{var d=b+c;for(c=b;a[c]&&!(c>=d);)++c;if(16<c-b&&a.buffer&&db)return db.decode(a.subarray(b,c));for(d="";b<c;){var e=a[b++];if(e&128){var h=a[b++]&63;if(192==(e&224))d+=String.fromCharCode((e&31)<<6|h);else{var k=a[b++]&63;e=224==(e&240)?(e&15)<<12|h<<6|k:(e&7)<<18|h<<12|k<<6|a[b++]&63;65536>e?d+=String.fromCharCode(e):(e-=65536,d+=String.fromCharCode(55296|e>>10,56320|e&1023))}}else d+=String.fromCharCode(e)}return d},
ua=(a,b)=>a?B(x,a,b):"",eb=(a,b)=>{for(var c=0,d=a.length-1;0<=d;d--){var e=a[d];"."===e?a.splice(d,1):".."===e?(a.splice(d,1),c++):c&&(a.splice(d,1),c--)}if(b)for(;c;c--)a.unshift("..");return a},ka=a=>{var b="/"===a.charAt(0),c="/"===a.slice(-1);(a=eb(a.split("/").filter(d=>!!d),!b).join("/"))||b||(a=".");a&&c&&(a+="/");return(b?"/":"")+a},fb=a=>{var b=/^(\/?|)([\s\S]*?)((?:\.{1,2}|[^\/]+?|)(\.[^.\/]*|))(?:[\/]*)$/.exec(a).slice(1);a=b[0];b=b[1];if(!a&&!b)return".";b&&=b.slice(0,-1);return a+b},
gb=a=>a&&a.match(/([^\/]+|\/)\/*$/)[1],hb=()=>{if(ca){var a=require("crypto");return b=>a.randomFillSync(b)}return b=>crypto.getRandomValues(b)},ib=a=>{(ib=hb())(a)},jb=(...a)=>{for(var b="",c=!1,d=a.length-1;-1<=d&&!c;d--){c=0<=d?a[d]:"/";if("string"!=typeof c)throw new TypeError("Arguments to path.resolve must be strings");if(!c)return"";b=c+"/"+b;c="/"===c.charAt(0)}b=eb(b.split("/").filter(e=>!!e),!c).join("/");return(c?"/":"")+b||"."},kb=[],ha=a=>{for(var b=0,c=0;c<a.length;++c){var d=a.charCodeAt(c);
127>=d?b++:2047>=d?b+=2:55296<=d&&57343>=d?(b+=4,++c):b+=3}return b},u=(a,b,c,d)=>{if(!(0<d))return 0;var e=c;d=c+d-1;for(var h=0;h<a.length;++h){var k=a.charCodeAt(h);if(55296<=k&&57343>=k){var q=a.charCodeAt(++h);k=65536+((k&1023)<<10)|q&1023}if(127>=k){if(c>=d)break;b[c++]=k}else{if(2047>=k){if(c+1>=d)break;b[c++]=192|k>>6}else{if(65535>=k){if(c+2>=d)break;b[c++]=224|k>>12}else{if(c+3>=d)break;b[c++]=240|k>>18;b[c++]=128|k>>12&63}b[c++]=128|k>>6&63}b[c++]=128|k&63}}b[c]=0;return c-e},ra=(a,b)=>
{var c=Array(ha(a)+1);a=u(a,c,0,c.length);b&&(c.length=a);return c},mb=[];function nb(a,b){mb[a]={input:[],output:[],cb:b};wb(a,xb)}
var xb={open(a){var b=mb[a.node.rdev];if(!b)throw new N(43);a.tty=b;a.seekable=!1},close(a){a.tty.cb.fsync(a.tty)},fsync(a){a.tty.cb.fsync(a.tty)},read(a,b,c,d){if(!a.tty||!a.tty.cb.xb)throw new N(60);for(var e=0,h=0;h<d;h++){try{var k=a.tty.cb.xb(a.tty)}catch(q){throw new N(29);}if(void 0===k&&0===e)throw new N(6);if(null===k||void 0===k)break;e++;b[c+h]=k}e&&(a.node.atime=Date.now());return e},write(a,b,c,d){if(!a.tty||!a.tty.cb.qb)throw new N(60);try{for(var e=0;e<d;e++)a.tty.cb.qb(a.tty,b[c+e])}catch(h){throw new N(29);
}d&&(a.node.mtime=a.node.ctime=Date.now());return e}},yb={xb(){a:{if(!kb.length){var a=null;if(ca){var b=Buffer.alloc(256),c=0,d=process.stdin.fd;try{c=fs.readSync(d,b,0,256)}catch(e){if(e.toString().includes("EOF"))c=0;else throw e;}0<c&&(a=b.slice(0,c).toString("utf-8"))}else"undefined"!=typeof window&&"function"==typeof window.prompt&&(a=window.prompt("Input: "),null!==a&&(a+="\n"));if(!a){a=null;break a}kb=ra(a,!0)}a=kb.shift()}return a},qb(a,b){null===b||10===b?(Ha(B(a.output)),a.output=[]):
0!=b&&a.output.push(b)},fsync(a){0<a.output?.length&&(Ha(B(a.output)),a.output=[])},Tb(){return{Ob:25856,Qb:5,Nb:191,Pb:35387,Mb:[3,28,127,21,4,0,1,0,17,19,26,0,18,15,23,22,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]}},Ub(){return 0},Vb(){return[24,80]}},zb={qb(a,b){null===b||10===b?(Ia(B(a.output)),a.output=[]):0!=b&&a.output.push(b)},fsync(a){0<a.output?.length&&(Ia(B(a.output)),a.output=[])}},O={Wa:null,Xa(){return O.createNode(null,"/",16895,0)},createNode(a,b,c,d){if(24576===(c&61440)||4096===(c&61440))throw new N(63);
O.Wa||(O.Wa={dir:{node:{Ta:O.La.Ta,Ua:O.La.Ua,lookup:O.La.lookup,hb:O.La.hb,rename:O.La.rename,unlink:O.La.unlink,rmdir:O.La.rmdir,readdir:O.La.readdir,symlink:O.La.symlink},stream:{Va:O.Ma.Va}},file:{node:{Ta:O.La.Ta,Ua:O.La.Ua},stream:{Va:O.Ma.Va,read:O.Ma.read,write:O.Ma.write,ib:O.Ma.ib,jb:O.Ma.jb}},link:{node:{Ta:O.La.Ta,Ua:O.La.Ua,readlink:O.La.readlink},stream:{}},ub:{node:{Ta:O.La.Ta,Ua:O.La.Ua},stream:Ab}});c=Bb(a,b,c,d);P(c.mode)?(c.La=O.Wa.dir.node,c.Ma=O.Wa.dir.stream,c.Na={}):32768===
(c.mode&61440)?(c.La=O.Wa.file.node,c.Ma=O.Wa.file.stream,c.Ra=0,c.Na=null):40960===(c.mode&61440)?(c.La=O.Wa.link.node,c.Ma=O.Wa.link.stream):8192===(c.mode&61440)&&(c.La=O.Wa.ub.node,c.Ma=O.Wa.ub.stream);c.atime=c.mtime=c.ctime=Date.now();a&&(a.Na[b]=c,a.atime=a.mtime=a.ctime=c.atime);return c},Sb(a){return a.Na?a.Na.subarray?a.Na.subarray(0,a.Ra):new Uint8Array(a.Na):new Uint8Array(0)},La:{Ta(a){var b={};b.dev=8192===(a.mode&61440)?a.id:1;b.ino=a.id;b.mode=a.mode;b.nlink=1;b.uid=0;b.gid=0;b.rdev=
a.rdev;P(a.mode)?b.size=4096:32768===(a.mode&61440)?b.size=a.Ra:40960===(a.mode&61440)?b.size=a.link.length:b.size=0;b.atime=new Date(a.atime);b.mtime=new Date(a.mtime);b.ctime=new Date(a.ctime);b.blksize=4096;b.blocks=Math.ceil(b.size/b.blksize);return b},Ua(a,b){for(var c of["mode","atime","mtime","ctime"])null!=b[c]&&(a[c]=b[c]);void 0!==b.size&&(b=b.size,a.Ra!=b&&(0==b?(a.Na=null,a.Ra=0):(c=a.Na,a.Na=new Uint8Array(b),c&&a.Na.set(c.subarray(0,Math.min(b,a.Ra))),a.Ra=b)))},lookup(){throw O.vb;
},hb(a,b,c,d){return O.createNode(a,b,c,d)},rename(a,b,c){try{var d=Q(b,c)}catch(h){}if(d){if(P(a.mode))for(var e in d.Na)throw new N(55);Cb(d)}delete a.parent.Na[a.name];b.Na[c]=a;a.name=c;b.ctime=b.mtime=a.parent.ctime=a.parent.mtime=Date.now()},unlink(a,b){delete a.Na[b];a.ctime=a.mtime=Date.now()},rmdir(a,b){var c=Q(a,b),d;for(d in c.Na)throw new N(55);delete a.Na[b];a.ctime=a.mtime=Date.now()},readdir(a){return[".","..",...Object.keys(a.Na)]},symlink(a,b,c){a=O.createNode(a,b,41471,0);a.link=
c;return a},readlink(a){if(40960!==(a.mode&61440))throw new N(28);return a.link}},Ma:{read(a,b,c,d,e){var h=a.node.Na;if(e>=a.node.Ra)return 0;a=Math.min(a.node.Ra-e,d);if(8<a&&h.subarray)b.set(h.subarray(e,e+a),c);else for(d=0;d<a;d++)b[c+d]=h[e+d];return a},write(a,b,c,d,e,h){b.buffer===p.buffer&&(h=!1);if(!d)return 0;a=a.node;a.mtime=a.ctime=Date.now();if(b.subarray&&(!a.Na||a.Na.subarray)){if(h)return a.Na=b.subarray(c,c+d),a.Ra=d;if(0===a.Ra&&0===e)return a.Na=b.slice(c,c+d),a.Ra=d;if(e+d<=a.Ra)return a.Na.set(b.subarray(c,
c+d),e),d}h=e+d;var k=a.Na?a.Na.length:0;k>=h||(h=Math.max(h,k*(1048576>k?2:1.125)>>>0),0!=k&&(h=Math.max(h,256)),k=a.Na,a.Na=new Uint8Array(h),0<a.Ra&&a.Na.set(k.subarray(0,a.Ra),0));if(a.Na.subarray&&b.subarray)a.Na.set(b.subarray(c,c+d),e);else for(h=0;h<d;h++)a.Na[e+h]=b[c+h];a.Ra=Math.max(a.Ra,e+d);return d},Va(a,b,c){1===c?b+=a.position:2===c&&32768===(a.node.mode&61440)&&(b+=a.node.Ra);if(0>b)throw new N(28);return b},ib(a,b,c,d,e){if(32768!==(a.node.mode&61440))throw new N(43);a=a.node.Na;
if(e&2||!a||a.buffer!==p.buffer){e=!0;d=65536*Math.ceil(b/65536);var h=Db(65536,d);h&&x.fill(0,h,h+d);d=h;if(!d)throw new N(48);if(a){if(0<c||c+b<a.length)a.subarray?a=a.subarray(c,c+b):a=Array.prototype.slice.call(a,c,c+b);p.set(a,d)}}else e=!1,d=a.byteOffset;return{Kb:d,Ab:e}},jb(a,b,c,d){O.Ma.write(a,b,0,d,c,!1);return 0}}},la=(a,b)=>{var c=0;a&&(c|=365);b&&(c|=146);return c},Eb=null,Fb={},Gb=[],Hb=1,R=null,Ib=!1,Jb=!0,Kb={},N=class{name="ErrnoError";constructor(a){this.Pa=a}},Lb=class{gb={};node=null;get flags(){return this.gb.flags}set flags(a){this.gb.flags=
a}get position(){return this.gb.position}set position(a){this.gb.position=a}},Mb=class{La={};Ma={};ab=null;constructor(a,b,c,d){a||=this;this.parent=a;this.Xa=a.Xa;this.id=Hb++;this.name=b;this.mode=c;this.rdev=d;this.atime=this.mtime=this.ctime=Date.now()}get read(){return 365===(this.mode&365)}set read(a){a?this.mode|=365:this.mode&=-366}get write(){return 146===(this.mode&146)}set write(a){a?this.mode|=146:this.mode&=-147}};
function S(a,b={}){if(!a)throw new N(44);b.nb??(b.nb=!0);"/"===a.charAt(0)||(a="//"+a);var c=0;a:for(;40>c;c++){a=a.split("/").filter(q=>!!q);for(var d=Eb,e="/",h=0;h<a.length;h++){var k=h===a.length-1;if(k&&b.parent)break;if("."!==a[h])if(".."===a[h])e=fb(e),d=d.parent;else{e=ka(e+"/"+a[h]);try{d=Q(d,a[h])}catch(q){if(44===q?.Pa&&k&&b.Jb)return{path:e};throw q;}!d.ab||k&&!b.nb||(d=d.ab.root);if(40960===(d.mode&61440)&&(!k||b.$a)){if(!d.La.readlink)throw new N(52);d=d.La.readlink(d);"/"===d.charAt(0)||
(d=fb(e)+"/"+d);a=d+"/"+a.slice(h+1).join("/");continue a}}}return{path:e,node:d}}throw new N(32);}function ja(a){for(var b;;){if(a===a.parent)return a=a.Xa.zb,b?"/"!==a[a.length-1]?`${a}/${b}`:a+b:a;b=b?`${a.name}/${b}`:a.name;a=a.parent}}function Nb(a,b){for(var c=0,d=0;d<b.length;d++)c=(c<<5)-c+b.charCodeAt(d)|0;return(a+c>>>0)%R.length}function Cb(a){var b=Nb(a.parent.id,a.name);if(R[b]===a)R[b]=a.bb;else for(b=R[b];b;){if(b.bb===a){b.bb=a.bb;break}b=b.bb}}
function Q(a,b){var c=P(a.mode)?(c=Ob(a,"x"))?c:a.La.lookup?0:2:54;if(c)throw new N(c);for(c=R[Nb(a.id,b)];c;c=c.bb){var d=c.name;if(c.parent.id===a.id&&d===b)return c}return a.La.lookup(a,b)}function Bb(a,b,c,d){a=new Mb(a,b,c,d);b=Nb(a.parent.id,a.name);a.bb=R[b];return R[b]=a}function P(a){return 16384===(a&61440)}function Pb(a){var b=["r","w","rw"][a&3];a&512&&(b+="w");return b}
function Ob(a,b){if(Jb)return 0;if(!b.includes("r")||a.mode&292){if(b.includes("w")&&!(a.mode&146)||b.includes("x")&&!(a.mode&73))return 2}else return 2;return 0}function Qb(a,b){if(!P(a.mode))return 54;try{return Q(a,b),20}catch(c){}return Ob(a,"wx")}function Rb(a,b,c){try{var d=Q(a,b)}catch(e){return e.Pa}if(a=Ob(a,"wx"))return a;if(c){if(!P(d.mode))return 54;if(d===d.parent||"/"===ja(d))return 10}else if(P(d.mode))return 31;return 0}function Sb(a){if(!a)throw new N(63);return a}
function T(a){a=Gb[a];if(!a)throw new N(8);return a}function Tb(a,b=-1){a=Object.assign(new Lb,a);if(-1==b)a:{for(b=0;4096>=b;b++)if(!Gb[b])break a;throw new N(33);}a.fd=b;return Gb[b]=a}function Ub(a,b=-1){a=Tb(a,b);a.Ma?.Rb?.(a);return a}function Vb(a,b,c){var d=a?.Ma.Ua;a=d?a:b;d??=b.La.Ua;Sb(d);d(a,c)}var Ab={open(a){a.Ma=Fb[a.node.rdev].Ma;a.Ma.open?.(a)},Va(){throw new N(70);}};function wb(a,b){Fb[a]={Ma:b}}
function Wb(a,b){var c="/"===b;if(c&&Eb)throw new N(10);if(!c&&b){var d=S(b,{nb:!1});b=d.path;d=d.node;if(d.ab)throw new N(10);if(!P(d.mode))throw new N(54);}b={type:a,Wb:{},zb:b,Ib:[]};a=a.Xa(b);a.Xa=b;b.root=a;c?Eb=a:d&&(d.ab=b,d.Xa&&d.Xa.Ib.push(b))}function Xb(a,b,c){var d=S(a,{parent:!0}).node;a=gb(a);if(!a)throw new N(28);if("."===a||".."===a)throw new N(20);var e=Qb(d,a);if(e)throw new N(e);if(!d.La.hb)throw new N(63);return d.La.hb(d,a,b,c)}
function ma(a,b=438){return Xb(a,b&4095|32768,0)}function U(a,b=511){return Xb(a,b&1023|16384,0)}function Yb(a,b,c){"undefined"==typeof c&&(c=b,b=438);Xb(a,b|8192,c)}function Zb(a,b){if(!jb(a))throw new N(44);var c=S(b,{parent:!0}).node;if(!c)throw new N(44);b=gb(b);var d=Qb(c,b);if(d)throw new N(d);if(!c.La.symlink)throw new N(63);c.La.symlink(c,b,a)}
function $b(a){var b=S(a,{parent:!0}).node;a=gb(a);var c=Q(b,a),d=Rb(b,a,!0);if(d)throw new N(d);if(!b.La.rmdir)throw new N(63);if(c.ab)throw new N(10);b.La.rmdir(b,a);Cb(c)}function za(a){var b=S(a,{parent:!0}).node;if(!b)throw new N(44);a=gb(a);var c=Q(b,a),d=Rb(b,a,!1);if(d)throw new N(d);if(!b.La.unlink)throw new N(63);if(c.ab)throw new N(10);b.La.unlink(b,a);Cb(c)}function ac(a,b){a=S(a,{$a:!b}).node;return Sb(a.La.Ta)(a)}
function bc(a,b,c,d){Vb(a,b,{mode:c&4095|b.mode&-4096,ctime:Date.now(),Fb:d})}function na(a,b){a="string"==typeof a?S(a,{$a:!0}).node:a;bc(null,a,b)}function cc(a,b,c){if(P(b.mode))throw new N(31);if(32768!==(b.mode&61440))throw new N(28);var d=Ob(b,"w");if(d)throw new N(d);Vb(a,b,{size:c,timestamp:Date.now()})}
function oa(a,b,c=438){if(""===a)throw new N(44);if("string"==typeof b){var d={r:0,"r+":2,w:577,"w+":578,a:1089,"a+":1090}[b];if("undefined"==typeof d)throw Error(`Unknown file open mode: ${b}`);b=d}c=b&64?c&4095|32768:0;if("object"==typeof a)d=a;else{var e=a.endsWith("/");a=S(a,{$a:!(b&131072),Jb:!0});d=a.node;a=a.path}var h=!1;if(b&64)if(d){if(b&128)throw new N(20);}else{if(e)throw new N(31);d=Xb(a,c|511,0);h=!0}if(!d)throw new N(44);8192===(d.mode&61440)&&(b&=-513);if(b&65536&&!P(d.mode))throw new N(54);
if(!h&&(e=d?40960===(d.mode&61440)?32:P(d.mode)&&("r"!==Pb(b)||b&576)?31:Ob(d,Pb(b)):44))throw new N(e);b&512&&!h&&(e=d,e="string"==typeof e?S(e,{$a:!0}).node:e,cc(null,e,0));b&=-131713;e=Tb({node:d,path:ja(d),flags:b,seekable:!0,position:0,Ma:d.Ma,Lb:[],error:!1});e.Ma.open&&e.Ma.open(e);h&&na(d,c&511);!f.logReadFiles||b&1||a in Kb||(Kb[a]=1);return e}function qa(a){if(null===a.fd)throw new N(8);a.ob&&(a.ob=null);try{a.Ma.close&&a.Ma.close(a)}catch(b){throw b;}finally{Gb[a.fd]=null}a.fd=null}
function mc(a,b,c){if(null===a.fd)throw new N(8);if(!a.seekable||!a.Ma.Va)throw new N(70);if(0!=c&&1!=c&&2!=c)throw new N(28);a.position=a.Ma.Va(a,b,c);a.Lb=[]}function Ec(a,b,c,d,e){if(0>d||0>e)throw new N(28);if(null===a.fd)throw new N(8);if(1===(a.flags&2097155))throw new N(8);if(P(a.node.mode))throw new N(31);if(!a.Ma.read)throw new N(28);var h="undefined"!=typeof e;if(!h)e=a.position;else if(!a.seekable)throw new N(70);b=a.Ma.read(a,b,c,d,e);h||(a.position+=b);return b}
function pa(a,b,c,d,e){if(0>d||0>e)throw new N(28);if(null===a.fd)throw new N(8);if(0===(a.flags&2097155))throw new N(8);if(P(a.node.mode))throw new N(31);if(!a.Ma.write)throw new N(28);a.seekable&&a.flags&1024&&mc(a,0,2);var h="undefined"!=typeof e;if(!h)e=a.position;else if(!a.seekable)throw new N(70);b=a.Ma.write(a,b,c,d,e,void 0);h||(a.position+=b);return b}
function ya(a){var b="binary";if("utf8"!==b&&"binary"!==b)throw Error(`Invalid encoding type "${b}"`);var c;var d=oa(a,d||0);a=ac(a).size;var e=new Uint8Array(a);Ec(d,e,0,a,0);"utf8"===b?c=B(e):"binary"===b&&(c=e);qa(d);return c}
function V(a,b,c){a=ka("/dev/"+a);var d=la(!!b,!!c);V.yb??(V.yb=64);var e=V.yb++<<8|0;wb(e,{open(h){h.seekable=!1},close(){c?.buffer?.length&&c(10)},read(h,k,q,w){for(var v=0,C=0;C<w;C++){try{var G=b()}catch(pb){throw new N(29);}if(void 0===G&&0===v)throw new N(6);if(null===G||void 0===G)break;v++;k[q+C]=G}v&&(h.node.atime=Date.now());return v},write(h,k,q,w){for(var v=0;v<w;v++)try{c(k[q+v])}catch(C){throw new N(29);}w&&(h.node.mtime=h.node.ctime=Date.now());return v}});Yb(a,d,e)}var W={};
function Gc(a,b,c){if("/"===b.charAt(0))return b;a=-100===a?"/":T(a).path;if(0==b.length){if(!c)throw new N(44);return a}return a+"/"+b}
function Hc(a,b){E[a>>2]=b.dev;E[a+4>>2]=b.mode;F[a+8>>2]=b.nlink;E[a+12>>2]=b.uid;E[a+16>>2]=b.gid;E[a+20>>2]=b.rdev;H[a+24>>3]=BigInt(b.size);E[a+32>>2]=4096;E[a+36>>2]=b.blocks;var c=b.atime.getTime(),d=b.mtime.getTime(),e=b.ctime.getTime();H[a+40>>3]=BigInt(Math.floor(c/1E3));F[a+48>>2]=c%1E3*1E6;H[a+56>>3]=BigInt(Math.floor(d/1E3));F[a+64>>2]=d%1E3*1E6;H[a+72>>3]=BigInt(Math.floor(e/1E3));F[a+80>>2]=e%1E3*1E6;H[a+88>>3]=BigInt(b.ino);return 0}
var Ic=void 0,Jc=()=>{var a=E[+Ic>>2];Ic+=4;return a},Kc=0,Lc=[0,31,60,91,121,152,182,213,244,274,305,335],Mc=[0,31,59,90,120,151,181,212,243,273,304,334],Nc={},Oc=a=>{Ma=a;cb||0<Kc||(f.onExit?.(a),La=!0);Da(a,new Ya(a))},Pc=a=>{if(!La)try{if(a(),!(cb||0<Kc))try{Ma=a=Ma,Oc(a)}catch(b){b instanceof Ya||"unwind"==b||Da(1,b)}}catch(b){b instanceof Ya||"unwind"==b||Da(1,b)}},Qc={},Sc=()=>{if(!Rc){var a={USER:"web_user",LOGNAME:"web_user",PATH:"/",PWD:"/",HOME:"/home/web_user",LANG:("object"==typeof navigator&&
navigator.languages&&navigator.languages[0]||"C").replace("-","_")+".UTF-8",_:Ca||"./this.program"},b;for(b in Qc)void 0===Qc[b]?delete a[b]:a[b]=Qc[b];var c=[];for(b in a)c.push(`${b}=${a[b]}`);Rc=c}return Rc},Rc,xa=a=>{var b=ha(a)+1,c=z(b);u(a,x,c,b);return c},Tc=(a,b,c,d)=>{var e={string:v=>{var C=0;null!==v&&void 0!==v&&0!==v&&(C=xa(v));return C},array:v=>{var C=z(v.length);p.set(v,C);return C}};a=f["_"+a];var h=[],k=0;if(d)for(var q=0;q<d.length;q++){var w=e[c[q]];w?(0===k&&(k=sa()),h[q]=w(d[q])):
h[q]=d[q]}c=a(...h);return c=function(v){0!==k&&wa(k);return"string"===b?v?B(x,v):"":"boolean"===b?!!v:v}(c)},ea=0,da=(a,b)=>{b=1==b?z(a.length):ia(a.length);a.subarray||a.slice||(a=new Uint8Array(a));x.set(a,b);return b},Uc,Vc=[],Y,A=a=>{Uc.delete(Y.get(a));Y.set(a,null);Vc.push(a)},Aa=(a,b)=>{if(!Uc){Uc=new WeakMap;var c=Y.length;if(Uc)for(var d=0;d<0+c;d++){var e=Y.get(d);e&&Uc.set(e,d)}}if(c=Uc.get(a)||0)return c;if(Vc.length)c=Vc.pop();else{try{Y.grow(1)}catch(w){if(!(w instanceof RangeError))throw w;
throw"Unable to grow wasm table. Set ALLOW_TABLE_GROWTH.";}c=Y.length-1}try{Y.set(c,a)}catch(w){if(!(w instanceof TypeError))throw w;if("function"==typeof WebAssembly.Function){var h=WebAssembly.Function;d={i:"i32",j:"i64",f:"f32",d:"f64",e:"externref",p:"i32"};e={parameters:[],results:"v"==b[0]?[]:[d[b[0]]]};for(var k=1;k<b.length;++k)e.parameters.push(d[b[k]]);b=new h(e,a)}else{d=[1];e=b.slice(0,1);b=b.slice(1);k={i:127,p:127,j:126,f:125,d:124,e:111};d.push(96);var q=b.length;128>q?d.push(q):d.push(q%
128|128,q>>7);for(h of b)d.push(k[h]);"v"==e?d.push(0):d.push(1,k[e]);b=[0,97,115,109,1,0,0,0,1];h=d.length;128>h?b.push(h):b.push(h%128|128,h>>7);b.push(...d);b.push(2,7,1,1,101,1,102,0,0,7,5,1,1,102,0,0);b=new WebAssembly.Module(new Uint8Array(b));b=(new WebAssembly.Instance(b,{e:{f:a}})).exports.f}Y.set(c,b)}Uc.set(a,c);return c};R=Array(4096);Wb(O,"/");U("/tmp");U("/home");U("/home/web_user");
(function(){U("/dev");wb(259,{read:()=>0,write:(d,e,h,k)=>k,Va:()=>0});Yb("/dev/null",259);nb(1280,yb);nb(1536,zb);Yb("/dev/tty",1280);Yb("/dev/tty1",1536);var a=new Uint8Array(1024),b=0,c=()=>{0===b&&(ib(a),b=a.byteLength);return a[--b]};V("random",c);V("urandom",c);U("/dev/shm");U("/dev/shm/tmp")})();
(function(){U("/proc");var a=U("/proc/self");U("/proc/self/fd");Wb({Xa(){var b=Bb(a,"fd",16895,73);b.Ma={Va:O.Ma.Va};b.La={lookup(c,d){c=+d;var e=T(c);c={parent:null,Xa:{zb:"fake"},La:{readlink:()=>e.path},id:c+1};return c.parent=c},readdir(){return Array.from(Gb.entries()).filter(([,c])=>c).map(([c])=>c.toString())}};return b}},"/proc/self/fd")})();O.vb=new N(44);O.vb.stack="<generic error, no stack>";
var Xc={a:(a,b,c,d)=>Ta(`Assertion failed: ${a?B(x,a):""}, at: `+[b?b?B(x,b):"":"unknown filename",c,d?d?B(x,d):"":"unknown function"]),i:function(a,b){try{return a=a?B(x,a):"",na(a,b),0}catch(c){if("undefined"==typeof W||"ErrnoError"!==c.name)throw c;return-c.Pa}},L:function(a,b,c){try{b=b?B(x,b):"";b=Gc(a,b);if(c&-8)return-28;var d=S(b,{$a:!0}).node;if(!d)return-44;a="";c&4&&(a+="r");c&2&&(a+="w");c&1&&(a+="x");return a&&Ob(d,a)?-2:0}catch(e){if("undefined"==typeof W||"ErrnoError"!==e.name)throw e;
return-e.Pa}},j:function(a,b){try{var c=T(a);bc(c,c.node,b,!1);return 0}catch(d){if("undefined"==typeof W||"ErrnoError"!==d.name)throw d;return-d.Pa}},h:function(a){try{var b=T(a);Vb(b,b.node,{timestamp:Date.now(),Fb:!1});return 0}catch(c){if("undefined"==typeof W||"ErrnoError"!==c.name)throw c;return-c.Pa}},b:function(a,b,c){Ic=c;try{var d=T(a);switch(b){case 0:var e=Jc();if(0>e)break;for(;Gb[e];)e++;return Ub(d,e).fd;case 1:case 2:return 0;case 3:return d.flags;case 4:return e=Jc(),d.flags|=e,0;
case 12:return e=Jc(),Na[e+0>>1]=2,0;case 13:case 14:return 0}return-28}catch(h){if("undefined"==typeof W||"ErrnoError"!==h.name)throw h;return-h.Pa}},g:function(a,b){try{var c=T(a),d=c.node,e=c.Ma.Ta;a=e?c:d;e??=d.La.Ta;Sb(e);var h=e(a);return Hc(b,h)}catch(k){if("undefined"==typeof W||"ErrnoError"!==k.name)throw k;return-k.Pa}},H:function(a,b){b=-9007199254740992>b||9007199254740992<b?NaN:Number(b);try{if(isNaN(b))return 61;var c=T(a);if(0>b||0===(c.flags&2097155))throw new N(28);cc(c,c.node,b);
return 0}catch(d){if("undefined"==typeof W||"ErrnoError"!==d.name)throw d;return-d.Pa}},G:function(a,b){try{if(0===b)return-28;var c=ha("/")+1;if(b<c)return-68;u("/",x,a,b);return c}catch(d){if("undefined"==typeof W||"ErrnoError"!==d.name)throw d;return-d.Pa}},K:function(a,b){try{return a=a?B(x,a):"",Hc(b,ac(a,!0))}catch(c){if("undefined"==typeof W||"ErrnoError"!==c.name)throw c;return-c.Pa}},C:function(a,b,c){try{return b=b?B(x,b):"",b=Gc(a,b),U(b,c),0}catch(d){if("undefined"==typeof W||"ErrnoError"!==
d.name)throw d;return-d.Pa}},J:function(a,b,c,d){try{b=b?B(x,b):"";var e=d&256;b=Gc(a,b,d&4096);return Hc(c,e?ac(b,!0):ac(b))}catch(h){if("undefined"==typeof W||"ErrnoError"!==h.name)throw h;return-h.Pa}},x:function(a,b,c,d){Ic=d;try{b=b?B(x,b):"";b=Gc(a,b);var e=d?Jc():0;return oa(b,c,e).fd}catch(h){if("undefined"==typeof W||"ErrnoError"!==h.name)throw h;return-h.Pa}},v:function(a,b,c,d){try{b=b?B(x,b):"";b=Gc(a,b);if(0>=d)return-28;var e=S(b).node;if(!e)throw new N(44);if(!e.La.readlink)throw new N(28);
var h=e.La.readlink(e);var k=Math.min(d,ha(h)),q=p[c+k];u(h,x,c,d+1);p[c+k]=q;return k}catch(w){if("undefined"==typeof W||"ErrnoError"!==w.name)throw w;return-w.Pa}},u:function(a){try{return a=a?B(x,a):"",$b(a),0}catch(b){if("undefined"==typeof W||"ErrnoError"!==b.name)throw b;return-b.Pa}},f:function(a,b){try{return a=a?B(x,a):"",Hc(b,ac(a))}catch(c){if("undefined"==typeof W||"ErrnoError"!==c.name)throw c;return-c.Pa}},r:function(a,b,c){try{return b=b?B(x,b):"",b=Gc(a,b),0===c?za(b):512===c?$b(b):
Ta("Invalid flags passed to unlinkat"),0}catch(d){if("undefined"==typeof W||"ErrnoError"!==d.name)throw d;return-d.Pa}},q:function(a,b,c){try{b=b?B(x,b):"";b=Gc(a,b,!0);var d=Date.now(),e,h;if(c){var k=F[c>>2]+4294967296*E[c+4>>2],q=E[c+8>>2];1073741823==q?e=d:1073741822==q?e=null:e=1E3*k+q/1E6;c+=16;k=F[c>>2]+4294967296*E[c+4>>2];q=E[c+8>>2];1073741823==q?h=d:1073741822==q?h=null:h=1E3*k+q/1E6}else h=e=d;if(null!==(h??e)){a=e;var w=S(b,{$a:!0}).node;Sb(w.La.Ua)(w,{atime:a,mtime:h})}return 0}catch(v){if("undefined"==
typeof W||"ErrnoError"!==v.name)throw v;return-v.Pa}},m:()=>Ta(""),l:()=>{cb=!1;Kc=0},A:function(a,b){a=-9007199254740992>a||9007199254740992<a?NaN:Number(a);a=new Date(1E3*a);E[b>>2]=a.getSeconds();E[b+4>>2]=a.getMinutes();E[b+8>>2]=a.getHours();E[b+12>>2]=a.getDate();E[b+16>>2]=a.getMonth();E[b+20>>2]=a.getFullYear()-1900;E[b+24>>2]=a.getDay();var c=a.getFullYear();E[b+28>>2]=(0!==c%4||0===c%100&&0!==c%400?Mc:Lc)[a.getMonth()]+a.getDate()-1|0;E[b+36>>2]=-(60*a.getTimezoneOffset());c=(new Date(a.getFullYear(),
6,1)).getTimezoneOffset();var d=(new Date(a.getFullYear(),0,1)).getTimezoneOffset();E[b+32>>2]=(c!=d&&a.getTimezoneOffset()==Math.min(d,c))|0},y:function(a,b,c,d,e,h,k){e=-9007199254740992>e||9007199254740992<e?NaN:Number(e);try{if(isNaN(e))return 61;var q=T(d);if(0!==(b&2)&&0===(c&2)&&2!==(q.flags&2097155))throw new N(2);if(1===(q.flags&2097155))throw new N(2);if(!q.Ma.ib)throw new N(43);if(!a)throw new N(28);var w=q.Ma.ib(q,a,e,b,c);var v=w.Kb;E[h>>2]=w.Ab;F[k>>2]=v;return 0}catch(C){if("undefined"==
typeof W||"ErrnoError"!==C.name)throw C;return-C.Pa}},z:function(a,b,c,d,e,h){h=-9007199254740992>h||9007199254740992<h?NaN:Number(h);try{var k=T(e);if(c&2){c=h;if(32768!==(k.node.mode&61440))throw new N(43);if(!(d&2)){var q=x.slice(a,a+b);k.Ma.jb&&k.Ma.jb(k,q,c,b,d)}}}catch(w){if("undefined"==typeof W||"ErrnoError"!==w.name)throw w;return-w.Pa}},n:(a,b)=>{Nc[a]&&(clearTimeout(Nc[a].id),delete Nc[a]);if(!b)return 0;var c=setTimeout(()=>{delete Nc[a];Pc(()=>Wc(a,performance.now()))},b);Nc[a]={id:c,
Xb:b};return 0},B:(a,b,c,d)=>{var e=(new Date).getFullYear(),h=(new Date(e,0,1)).getTimezoneOffset();e=(new Date(e,6,1)).getTimezoneOffset();F[a>>2]=60*Math.max(h,e);E[b>>2]=Number(h!=e);b=k=>{var q=Math.abs(k);return`UTC${0<=k?"-":"+"}${String(Math.floor(q/60)).padStart(2,"0")}${String(q%60).padStart(2,"0")}`};a=b(h);b=b(e);e<h?(u(a,x,c,17),u(b,x,d,17)):(u(a,x,d,17),u(b,x,c,17))},d:()=>Date.now(),s:()=>2147483648,c:()=>performance.now(),o:a=>{var b=x.length;a>>>=0;if(2147483648<a)return!1;for(var c=
1;4>=c;c*=2){var d=b*(1+.2/c);d=Math.min(d,a+100663296);a:{d=(Math.min(2147483648,65536*Math.ceil(Math.max(a,d)/65536))-Ka.buffer.byteLength+65535)/65536|0;try{Ka.grow(d);Qa();var e=1;break a}catch(h){}e=void 0}if(e)return!0}return!1},E:(a,b)=>{var c=0;Sc().forEach((d,e)=>{var h=b+c;e=F[a+4*e>>2]=h;for(h=0;h<d.length;++h)p[e++]=d.charCodeAt(h);p[e]=0;c+=d.length+1});return 0},F:(a,b)=>{var c=Sc();F[a>>2]=c.length;var d=0;c.forEach(e=>d+=e.length+1);F[b>>2]=d;return 0},e:function(a){try{var b=T(a);
qa(b);return 0}catch(c){if("undefined"==typeof W||"ErrnoError"!==c.name)throw c;return c.Pa}},p:function(a,b){try{var c=T(a);p[b]=c.tty?2:P(c.mode)?3:40960===(c.mode&61440)?7:4;Na[b+2>>1]=0;H[b+8>>3]=BigInt(0);H[b+16>>3]=BigInt(0);return 0}catch(d){if("undefined"==typeof W||"ErrnoError"!==d.name)throw d;return d.Pa}},w:function(a,b,c,d){try{a:{var e=T(a);a=b;for(var h,k=b=0;k<c;k++){var q=F[a>>2],w=F[a+4>>2];a+=8;var v=Ec(e,p,q,w,h);if(0>v){var C=-1;break a}b+=v;if(v<w)break;"undefined"!=typeof h&&
(h+=v)}C=b}F[d>>2]=C;return 0}catch(G){if("undefined"==typeof W||"ErrnoError"!==G.name)throw G;return G.Pa}},D:function(a,b,c,d){b=-9007199254740992>b||9007199254740992<b?NaN:Number(b);try{if(isNaN(b))return 61;var e=T(a);mc(e,b,c);H[d>>3]=BigInt(e.position);e.ob&&0===b&&0===c&&(e.ob=null);return 0}catch(h){if("undefined"==typeof W||"ErrnoError"!==h.name)throw h;return h.Pa}},I:function(a){try{var b=T(a);return b.Ma?.fsync?b.Ma.fsync(b):0}catch(c){if("undefined"==typeof W||"ErrnoError"!==c.name)throw c;
return c.Pa}},t:function(a,b,c,d){try{a:{var e=T(a);a=b;for(var h,k=b=0;k<c;k++){var q=F[a>>2],w=F[a+4>>2];a+=8;var v=pa(e,p,q,w,h);if(0>v){var C=-1;break a}b+=v;if(v<w)break;"undefined"!=typeof h&&(h+=v)}C=b}F[d>>2]=C;return 0}catch(G){if("undefined"==typeof W||"ErrnoError"!==G.name)throw G;return G.Pa}},k:Oc},Z;
(async function(){function a(c){Z=c.exports;Ka=Z.M;Qa();Y=Z.O;K--;f.monitorRunDependencies?.(K);0==K&&Sa&&(c=Sa,Sa=null,c());return Z}K++;f.monitorRunDependencies?.(K);var b={a:Xc};if(f.instantiateWasm)return new Promise(c=>{f.instantiateWasm(b,(d,e)=>{a(d,e);c(d.exports)})});Ua??=f.locateFile?f.locateFile("sql-wasm.wasm",D):D+"sql-wasm.wasm";return a((await Xa(b)).instance)})();f._sqlite3_free=a=>(f._sqlite3_free=Z.P)(a);f._sqlite3_value_text=a=>(f._sqlite3_value_text=Z.Q)(a);
f._sqlite3_prepare_v2=(a,b,c,d,e)=>(f._sqlite3_prepare_v2=Z.R)(a,b,c,d,e);f._sqlite3_step=a=>(f._sqlite3_step=Z.S)(a);f._sqlite3_reset=a=>(f._sqlite3_reset=Z.T)(a);f._sqlite3_exec=(a,b,c,d,e)=>(f._sqlite3_exec=Z.U)(a,b,c,d,e);f._sqlite3_finalize=a=>(f._sqlite3_finalize=Z.V)(a);f._sqlite3_column_name=(a,b)=>(f._sqlite3_column_name=Z.W)(a,b);f._sqlite3_column_text=(a,b)=>(f._sqlite3_column_text=Z.X)(a,b);f._sqlite3_column_type=(a,b)=>(f._sqlite3_column_type=Z.Y)(a,b);
f._sqlite3_errmsg=a=>(f._sqlite3_errmsg=Z.Z)(a);f._sqlite3_clear_bindings=a=>(f._sqlite3_clear_bindings=Z._)(a);f._sqlite3_value_blob=a=>(f._sqlite3_value_blob=Z.$)(a);f._sqlite3_value_bytes=a=>(f._sqlite3_value_bytes=Z.aa)(a);f._sqlite3_value_double=a=>(f._sqlite3_value_double=Z.ba)(a);f._sqlite3_value_int=a=>(f._sqlite3_value_int=Z.ca)(a);f._sqlite3_value_type=a=>(f._sqlite3_value_type=Z.da)(a);f._sqlite3_result_blob=(a,b,c,d)=>(f._sqlite3_result_blob=Z.ea)(a,b,c,d);
f._sqlite3_result_double=(a,b)=>(f._sqlite3_result_double=Z.fa)(a,b);f._sqlite3_result_error=(a,b,c)=>(f._sqlite3_result_error=Z.ga)(a,b,c);f._sqlite3_result_int=(a,b)=>(f._sqlite3_result_int=Z.ha)(a,b);f._sqlite3_result_int64=(a,b)=>(f._sqlite3_result_int64=Z.ia)(a,b);f._sqlite3_result_null=a=>(f._sqlite3_result_null=Z.ja)(a);f._sqlite3_result_text=(a,b,c,d)=>(f._sqlite3_result_text=Z.ka)(a,b,c,d);f._sqlite3_aggregate_context=(a,b)=>(f._sqlite3_aggregate_context=Z.la)(a,b);
f._sqlite3_column_count=a=>(f._sqlite3_column_count=Z.ma)(a);f._sqlite3_data_count=a=>(f._sqlite3_data_count=Z.na)(a);f._sqlite3_column_blob=(a,b)=>(f._sqlite3_column_blob=Z.oa)(a,b);f._sqlite3_column_bytes=(a,b)=>(f._sqlite3_column_bytes=Z.pa)(a,b);f._sqlite3_column_double=(a,b)=>(f._sqlite3_column_double=Z.qa)(a,b);f._sqlite3_bind_blob=(a,b,c,d,e)=>(f._sqlite3_bind_blob=Z.ra)(a,b,c,d,e);f._sqlite3_bind_double=(a,b,c)=>(f._sqlite3_bind_double=Z.sa)(a,b,c);
f._sqlite3_bind_int=(a,b,c)=>(f._sqlite3_bind_int=Z.ta)(a,b,c);f._sqlite3_bind_text=(a,b,c,d,e)=>(f._sqlite3_bind_text=Z.ua)(a,b,c,d,e);f._sqlite3_bind_parameter_index=(a,b)=>(f._sqlite3_bind_parameter_index=Z.va)(a,b);f._sqlite3_sql=a=>(f._sqlite3_sql=Z.wa)(a);f._sqlite3_normalized_sql=a=>(f._sqlite3_normalized_sql=Z.xa)(a);f._sqlite3_changes=a=>(f._sqlite3_changes=Z.ya)(a);f._sqlite3_close_v2=a=>(f._sqlite3_close_v2=Z.za)(a);
f._sqlite3_create_function_v2=(a,b,c,d,e,h,k,q,w)=>(f._sqlite3_create_function_v2=Z.Aa)(a,b,c,d,e,h,k,q,w);f._sqlite3_update_hook=(a,b,c)=>(f._sqlite3_update_hook=Z.Ba)(a,b,c);f._sqlite3_open=(a,b)=>(f._sqlite3_open=Z.Ca)(a,b);var ia=f._malloc=a=>(ia=f._malloc=Z.Da)(a),fa=f._free=a=>(fa=f._free=Z.Ea)(a);f._RegisterExtensionFunctions=a=>(f._RegisterExtensionFunctions=Z.Fa)(a);var Db=(a,b)=>(Db=Z.Ga)(a,b),Wc=(a,b)=>(Wc=Z.Ha)(a,b),wa=a=>(wa=Z.Ia)(a),z=a=>(z=Z.Ja)(a),sa=()=>(sa=Z.Ka)();
f.stackSave=()=>sa();f.stackRestore=a=>wa(a);f.stackAlloc=a=>z(a);f.cwrap=(a,b,c,d)=>{var e=!c||c.every(h=>"number"===h||"boolean"===h);return"string"!==b&&e&&!d?f["_"+a]:(...h)=>Tc(a,b,c,h)};f.addFunction=Aa;f.removeFunction=A;f.UTF8ToString=ua;f.ALLOC_NORMAL=ea;f.allocate=da;f.allocateUTF8OnStack=xa;
function Yc(){function a(){f.calledRun=!0;if(!La){if(!f.noFSInit&&!Ib){var b,c;Ib=!0;d??=f.stdin;b??=f.stdout;c??=f.stderr;d?V("stdin",d):Zb("/dev/tty","/dev/stdin");b?V("stdout",null,b):Zb("/dev/tty","/dev/stdout");c?V("stderr",null,c):Zb("/dev/tty1","/dev/stderr");oa("/dev/stdin",0);oa("/dev/stdout",1);oa("/dev/stderr",1)}Z.N();Jb=!1;f.onRuntimeInitialized?.();if(f.postRun)for("function"==typeof f.postRun&&(f.postRun=[f.postRun]);f.postRun.length;){var d=f.postRun.shift();$a.unshift(d)}Za($a)}}
if(0<K)Sa=Yc;else{if(f.preRun)for("function"==typeof f.preRun&&(f.preRun=[f.preRun]);f.preRun.length;)bb();Za(ab);0<K?Sa=Yc:f.setStatus?(f.setStatus("Running..."),setTimeout(()=>{setTimeout(()=>f.setStatus(""),1);a()},1)):a()}}if(f.preInit)for("function"==typeof f.preInit&&(f.preInit=[f.preInit]);0<f.preInit.length;)f.preInit.pop()();Yc();


        // The shell-pre.js and emcc-generated code goes above
        return Module;
    }); // The end of the promise being returned

  return initSqlJsPromise;
} // The end of our initSqlJs function

// This bit below is copied almost exactly from what you get when you use the MODULARIZE=1 flag with emcc
// However, we don't want to use the emcc modularization. See shell-pre.js
if (typeof exports === 'object' && typeof module === 'object'){
    module.exports = initSqlJs;
    // This will allow the module to be used in ES6 or CommonJS
    module.exports.default = initSqlJs;
}
else if (typeof define === 'function' && define['amd']) {
    define([], function() { return initSqlJs; });
}
else if (typeof exports === 'object'){
    exports["Module"] = initSqlJs;
}

;(() => {
const SAIDA = { saida: true };
const processo = { argv: ['', ''], env: {}, exit() { throw SAIDA; }, SAIDA };
const prontos = { processo: { exports: processo } };
let node = null;
const codigo = {
"noble/crypto"(module, exports, require, __dirname, process, Buffer) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.crypto = void 0;
exports.crypto = typeof globalThis === 'object' && 'crypto' in globalThis ? globalThis.crypto : undefined;
//# sourceMappingURL=crypto.js.map
},
"noble/hmac"(module, exports, require, __dirname, process, Buffer) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hmac = exports.HMAC = void 0;
/**
 * HMAC: RFC2104 message authentication code.
 * @module
 */
const utils_ts_1 = require("noble/utils");
class HMAC extends utils_ts_1.Hash {
    constructor(hash, _key) {
        super();
        this.finished = false;
        this.destroyed = false;
        (0, utils_ts_1.ahash)(hash);
        const key = (0, utils_ts_1.toBytes)(_key);
        this.iHash = hash.create();
        if (typeof this.iHash.update !== 'function')
            throw new Error('Expected instance of class which extends utils.Hash');
        this.blockLen = this.iHash.blockLen;
        this.outputLen = this.iHash.outputLen;
        const blockLen = this.blockLen;
        const pad = new Uint8Array(blockLen);
        // blockLen can be bigger than outputLen
        pad.set(key.length > blockLen ? hash.create().update(key).digest() : key);
        for (let i = 0; i < pad.length; i++)
            pad[i] ^= 0x36;
        this.iHash.update(pad);
        // By doing update (processing of first block) of outer hash here we can re-use it between multiple calls via clone
        this.oHash = hash.create();
        // Undo internal XOR && apply outer XOR
        for (let i = 0; i < pad.length; i++)
            pad[i] ^= 0x36 ^ 0x5c;
        this.oHash.update(pad);
        (0, utils_ts_1.clean)(pad);
    }
    update(buf) {
        (0, utils_ts_1.aexists)(this);
        this.iHash.update(buf);
        return this;
    }
    digestInto(out) {
        (0, utils_ts_1.aexists)(this);
        (0, utils_ts_1.abytes)(out, this.outputLen);
        this.finished = true;
        this.iHash.digestInto(out);
        this.oHash.update(out);
        this.oHash.digestInto(out);
        this.destroy();
    }
    digest() {
        const out = new Uint8Array(this.oHash.outputLen);
        this.digestInto(out);
        return out;
    }
    _cloneInto(to) {
        // Create new instance without calling constructor since key already in state and we don't know it.
        to || (to = Object.create(Object.getPrototypeOf(this), {}));
        const { oHash, iHash, finished, destroyed, blockLen, outputLen } = this;
        to = to;
        to.finished = finished;
        to.destroyed = destroyed;
        to.blockLen = blockLen;
        to.outputLen = outputLen;
        to.oHash = oHash._cloneInto(to.oHash);
        to.iHash = iHash._cloneInto(to.iHash);
        return to;
    }
    clone() {
        return this._cloneInto();
    }
    destroy() {
        this.destroyed = true;
        this.oHash.destroy();
        this.iHash.destroy();
    }
}
exports.HMAC = HMAC;
/**
 * HMAC: RFC2104 message authentication code.
 * @param hash - function that would be used e.g. sha256
 * @param key - message key
 * @param message - message data
 * @example
 * import { hmac } from '@noble/hashes/hmac';
 * import { sha256 } from '@noble/hashes/sha2';
 * const mac1 = hmac(sha256, 'key', 'message');
 */
const hmac = (hash, key, message) => new HMAC(hash, key).update(message).digest();
exports.hmac = hmac;
exports.hmac.create = (hash, key) => new HMAC(hash, key);
//# sourceMappingURL=hmac.js.map
},
"noble/pbkdf2"(module, exports, require, __dirname, process, Buffer) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pbkdf2 = pbkdf2;
exports.pbkdf2Async = pbkdf2Async;
/**
 * PBKDF (RFC 2898). Can be used to create a key from password and salt.
 * @module
 */
const hmac_ts_1 = require("noble/hmac");
// prettier-ignore
const utils_ts_1 = require("noble/utils");
// Common prologue and epilogue for sync/async functions
function pbkdf2Init(hash, _password, _salt, _opts) {
    (0, utils_ts_1.ahash)(hash);
    const opts = (0, utils_ts_1.checkOpts)({ dkLen: 32, asyncTick: 10 }, _opts);
    const { c, dkLen, asyncTick } = opts;
    (0, utils_ts_1.anumber)(c);
    (0, utils_ts_1.anumber)(dkLen);
    (0, utils_ts_1.anumber)(asyncTick);
    if (c < 1)
        throw new Error('iterations (c) should be >= 1');
    const password = (0, utils_ts_1.kdfInputToBytes)(_password);
    const salt = (0, utils_ts_1.kdfInputToBytes)(_salt);
    // DK = PBKDF2(PRF, Password, Salt, c, dkLen);
    const DK = new Uint8Array(dkLen);
    // U1 = PRF(Password, Salt + INT_32_BE(i))
    const PRF = hmac_ts_1.hmac.create(hash, password);
    const PRFSalt = PRF._cloneInto().update(salt);
    return { c, dkLen, asyncTick, DK, PRF, PRFSalt };
}
function pbkdf2Output(PRF, PRFSalt, DK, prfW, u) {
    PRF.destroy();
    PRFSalt.destroy();
    if (prfW)
        prfW.destroy();
    (0, utils_ts_1.clean)(u);
    return DK;
}
/**
 * PBKDF2-HMAC: RFC 2898 key derivation function
 * @param hash - hash function that would be used e.g. sha256
 * @param password - password from which a derived key is generated
 * @param salt - cryptographic salt
 * @param opts - {c, dkLen} where c is work factor and dkLen is output message size
 * @example
 * const key = pbkdf2(sha256, 'password', 'salt', { dkLen: 32, c: Math.pow(2, 18) });
 */
function pbkdf2(hash, password, salt, opts) {
    const { c, dkLen, DK, PRF, PRFSalt } = pbkdf2Init(hash, password, salt, opts);
    let prfW; // Working copy
    const arr = new Uint8Array(4);
    const view = (0, utils_ts_1.createView)(arr);
    const u = new Uint8Array(PRF.outputLen);
    // DK = T1 + T2 + ⋯ + Tdklen/hlen
    for (let ti = 1, pos = 0; pos < dkLen; ti++, pos += PRF.outputLen) {
        // Ti = F(Password, Salt, c, i)
        const Ti = DK.subarray(pos, pos + PRF.outputLen);
        view.setInt32(0, ti, false);
        // F(Password, Salt, c, i) = U1 ^ U2 ^ ⋯ ^ Uc
        // U1 = PRF(Password, Salt + INT_32_BE(i))
        (prfW = PRFSalt._cloneInto(prfW)).update(arr).digestInto(u);
        Ti.set(u.subarray(0, Ti.length));
        for (let ui = 1; ui < c; ui++) {
            // Uc = PRF(Password, Uc−1)
            PRF._cloneInto(prfW).update(u).digestInto(u);
            for (let i = 0; i < Ti.length; i++)
                Ti[i] ^= u[i];
        }
    }
    return pbkdf2Output(PRF, PRFSalt, DK, prfW, u);
}
/**
 * PBKDF2-HMAC: RFC 2898 key derivation function. Async version.
 * @example
 * await pbkdf2Async(sha256, 'password', 'salt', { dkLen: 32, c: 500_000 });
 */
async function pbkdf2Async(hash, password, salt, opts) {
    const { c, dkLen, asyncTick, DK, PRF, PRFSalt } = pbkdf2Init(hash, password, salt, opts);
    let prfW; // Working copy
    const arr = new Uint8Array(4);
    const view = (0, utils_ts_1.createView)(arr);
    const u = new Uint8Array(PRF.outputLen);
    // DK = T1 + T2 + ⋯ + Tdklen/hlen
    for (let ti = 1, pos = 0; pos < dkLen; ti++, pos += PRF.outputLen) {
        // Ti = F(Password, Salt, c, i)
        const Ti = DK.subarray(pos, pos + PRF.outputLen);
        view.setInt32(0, ti, false);
        // F(Password, Salt, c, i) = U1 ^ U2 ^ ⋯ ^ Uc
        // U1 = PRF(Password, Salt + INT_32_BE(i))
        (prfW = PRFSalt._cloneInto(prfW)).update(arr).digestInto(u);
        Ti.set(u.subarray(0, Ti.length));
        await (0, utils_ts_1.asyncLoop)(c - 1, asyncTick, () => {
            // Uc = PRF(Password, Uc−1)
            PRF._cloneInto(prfW).update(u).digestInto(u);
            for (let i = 0; i < Ti.length; i++)
                Ti[i] ^= u[i];
        });
    }
    return pbkdf2Output(PRF, PRFSalt, DK, prfW, u);
}
//# sourceMappingURL=pbkdf2.js.map
},
"noble/scrypt"(module, exports, require, __dirname, process, Buffer) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scrypt = scrypt;
exports.scryptAsync = scryptAsync;
/**
 * RFC 7914 Scrypt KDF. Can be used to create a key from password and salt.
 * @module
 */
const pbkdf2_ts_1 = require("noble/pbkdf2");
const sha2_ts_1 = require("noble/sha2");
// prettier-ignore
const utils_ts_1 = require("noble/utils");
// The main Scrypt loop: uses Salsa extensively.
// Six versions of the function were tried, this is the fastest one.
// prettier-ignore
function XorAndSalsa(prev, pi, input, ii, out, oi) {
    // Based on https://cr.yp.to/salsa20.html
    // Xor blocks
    let y00 = prev[pi++] ^ input[ii++], y01 = prev[pi++] ^ input[ii++];
    let y02 = prev[pi++] ^ input[ii++], y03 = prev[pi++] ^ input[ii++];
    let y04 = prev[pi++] ^ input[ii++], y05 = prev[pi++] ^ input[ii++];
    let y06 = prev[pi++] ^ input[ii++], y07 = prev[pi++] ^ input[ii++];
    let y08 = prev[pi++] ^ input[ii++], y09 = prev[pi++] ^ input[ii++];
    let y10 = prev[pi++] ^ input[ii++], y11 = prev[pi++] ^ input[ii++];
    let y12 = prev[pi++] ^ input[ii++], y13 = prev[pi++] ^ input[ii++];
    let y14 = prev[pi++] ^ input[ii++], y15 = prev[pi++] ^ input[ii++];
    // Save state to temporary variables (salsa)
    let x00 = y00, x01 = y01, x02 = y02, x03 = y03, x04 = y04, x05 = y05, x06 = y06, x07 = y07, x08 = y08, x09 = y09, x10 = y10, x11 = y11, x12 = y12, x13 = y13, x14 = y14, x15 = y15;
    // Main loop (salsa)
    for (let i = 0; i < 8; i += 2) {
        x04 ^= (0, utils_ts_1.rotl)(x00 + x12 | 0, 7);
        x08 ^= (0, utils_ts_1.rotl)(x04 + x00 | 0, 9);
        x12 ^= (0, utils_ts_1.rotl)(x08 + x04 | 0, 13);
        x00 ^= (0, utils_ts_1.rotl)(x12 + x08 | 0, 18);
        x09 ^= (0, utils_ts_1.rotl)(x05 + x01 | 0, 7);
        x13 ^= (0, utils_ts_1.rotl)(x09 + x05 | 0, 9);
        x01 ^= (0, utils_ts_1.rotl)(x13 + x09 | 0, 13);
        x05 ^= (0, utils_ts_1.rotl)(x01 + x13 | 0, 18);
        x14 ^= (0, utils_ts_1.rotl)(x10 + x06 | 0, 7);
        x02 ^= (0, utils_ts_1.rotl)(x14 + x10 | 0, 9);
        x06 ^= (0, utils_ts_1.rotl)(x02 + x14 | 0, 13);
        x10 ^= (0, utils_ts_1.rotl)(x06 + x02 | 0, 18);
        x03 ^= (0, utils_ts_1.rotl)(x15 + x11 | 0, 7);
        x07 ^= (0, utils_ts_1.rotl)(x03 + x15 | 0, 9);
        x11 ^= (0, utils_ts_1.rotl)(x07 + x03 | 0, 13);
        x15 ^= (0, utils_ts_1.rotl)(x11 + x07 | 0, 18);
        x01 ^= (0, utils_ts_1.rotl)(x00 + x03 | 0, 7);
        x02 ^= (0, utils_ts_1.rotl)(x01 + x00 | 0, 9);
        x03 ^= (0, utils_ts_1.rotl)(x02 + x01 | 0, 13);
        x00 ^= (0, utils_ts_1.rotl)(x03 + x02 | 0, 18);
        x06 ^= (0, utils_ts_1.rotl)(x05 + x04 | 0, 7);
        x07 ^= (0, utils_ts_1.rotl)(x06 + x05 | 0, 9);
        x04 ^= (0, utils_ts_1.rotl)(x07 + x06 | 0, 13);
        x05 ^= (0, utils_ts_1.rotl)(x04 + x07 | 0, 18);
        x11 ^= (0, utils_ts_1.rotl)(x10 + x09 | 0, 7);
        x08 ^= (0, utils_ts_1.rotl)(x11 + x10 | 0, 9);
        x09 ^= (0, utils_ts_1.rotl)(x08 + x11 | 0, 13);
        x10 ^= (0, utils_ts_1.rotl)(x09 + x08 | 0, 18);
        x12 ^= (0, utils_ts_1.rotl)(x15 + x14 | 0, 7);
        x13 ^= (0, utils_ts_1.rotl)(x12 + x15 | 0, 9);
        x14 ^= (0, utils_ts_1.rotl)(x13 + x12 | 0, 13);
        x15 ^= (0, utils_ts_1.rotl)(x14 + x13 | 0, 18);
    }
    // Write output (salsa)
    out[oi++] = (y00 + x00) | 0;
    out[oi++] = (y01 + x01) | 0;
    out[oi++] = (y02 + x02) | 0;
    out[oi++] = (y03 + x03) | 0;
    out[oi++] = (y04 + x04) | 0;
    out[oi++] = (y05 + x05) | 0;
    out[oi++] = (y06 + x06) | 0;
    out[oi++] = (y07 + x07) | 0;
    out[oi++] = (y08 + x08) | 0;
    out[oi++] = (y09 + x09) | 0;
    out[oi++] = (y10 + x10) | 0;
    out[oi++] = (y11 + x11) | 0;
    out[oi++] = (y12 + x12) | 0;
    out[oi++] = (y13 + x13) | 0;
    out[oi++] = (y14 + x14) | 0;
    out[oi++] = (y15 + x15) | 0;
}
function BlockMix(input, ii, out, oi, r) {
    // The block B is r 128-byte chunks (which is equivalent of 2r 64-byte chunks)
    let head = oi + 0;
    let tail = oi + 16 * r;
    for (let i = 0; i < 16; i++)
        out[tail + i] = input[ii + (2 * r - 1) * 16 + i]; // X ← B[2r−1]
    for (let i = 0; i < r; i++, head += 16, ii += 16) {
        // We write odd & even Yi at same time. Even: 0bXXXXX0 Odd:  0bXXXXX1
        XorAndSalsa(out, tail, input, ii, out, head); // head[i] = Salsa(blockIn[2*i] ^ tail[i-1])
        if (i > 0)
            tail += 16; // First iteration overwrites tmp value in tail
        XorAndSalsa(out, head, input, (ii += 16), out, tail); // tail[i] = Salsa(blockIn[2*i+1] ^ head[i])
    }
}
// Common prologue and epilogue for sync/async functions
function scryptInit(password, salt, _opts) {
    // Maxmem - 1GB+1KB by default
    const opts = (0, utils_ts_1.checkOpts)({
        dkLen: 32,
        asyncTick: 10,
        maxmem: 1024 ** 3 + 1024,
    }, _opts);
    const { N, r, p, dkLen, asyncTick, maxmem, onProgress } = opts;
    (0, utils_ts_1.anumber)(N);
    (0, utils_ts_1.anumber)(r);
    (0, utils_ts_1.anumber)(p);
    (0, utils_ts_1.anumber)(dkLen);
    (0, utils_ts_1.anumber)(asyncTick);
    (0, utils_ts_1.anumber)(maxmem);
    if (onProgress !== undefined && typeof onProgress !== 'function')
        throw new Error('progressCb should be function');
    const blockSize = 128 * r;
    const blockSize32 = blockSize / 4;
    // Max N is 2^32 (Integrify is 32-bit). Real limit is 2^22: JS engines Uint8Array limit is 4GB in 2024.
    // Spec check `N >= 2^(blockSize / 8)` is not done for compat with popular libs,
    // which used incorrect r: 1, p: 8. Also, the check seems to be a spec error:
    // https://www.rfc-editor.org/errata_search.php?rfc=7914
    const pow32 = Math.pow(2, 32);
    if (N <= 1 || (N & (N - 1)) !== 0 || N > pow32) {
        throw new Error('Scrypt: N must be larger than 1, a power of 2, and less than 2^32');
    }
    if (p < 0 || p > ((pow32 - 1) * 32) / blockSize) {
        throw new Error('Scrypt: p must be a positive integer less than or equal to ((2^32 - 1) * 32) / (128 * r)');
    }
    if (dkLen < 0 || dkLen > (pow32 - 1) * 32) {
        throw new Error('Scrypt: dkLen should be positive integer less than or equal to (2^32 - 1) * 32');
    }
    const memUsed = blockSize * (N + p);
    if (memUsed > maxmem) {
        throw new Error('Scrypt: memused is bigger than maxMem. Expected 128 * r * (N + p) > maxmem of ' + maxmem);
    }
    // [B0...Bp−1] ← PBKDF2HMAC-SHA256(Passphrase, Salt, 1, blockSize*ParallelizationFactor)
    // Since it has only one iteration there is no reason to use async variant
    const B = (0, pbkdf2_ts_1.pbkdf2)(sha2_ts_1.sha256, password, salt, { c: 1, dkLen: blockSize * p });
    const B32 = (0, utils_ts_1.u32)(B);
    // Re-used between parallel iterations. Array(iterations) of B
    const V = (0, utils_ts_1.u32)(new Uint8Array(blockSize * N));
    const tmp = (0, utils_ts_1.u32)(new Uint8Array(blockSize));
    let blockMixCb = () => { };
    if (onProgress) {
        const totalBlockMix = 2 * N * p;
        // Invoke callback if progress changes from 10.01 to 10.02
        // Allows to draw smooth progress bar on up to 8K screen
        const callbackPer = Math.max(Math.floor(totalBlockMix / 10000), 1);
        let blockMixCnt = 0;
        blockMixCb = () => {
            blockMixCnt++;
            if (onProgress && (!(blockMixCnt % callbackPer) || blockMixCnt === totalBlockMix))
                onProgress(blockMixCnt / totalBlockMix);
        };
    }
    return { N, r, p, dkLen, blockSize32, V, B32, B, tmp, blockMixCb, asyncTick };
}
function scryptOutput(password, dkLen, B, V, tmp) {
    const res = (0, pbkdf2_ts_1.pbkdf2)(sha2_ts_1.sha256, password, B, { c: 1, dkLen });
    (0, utils_ts_1.clean)(B, V, tmp);
    return res;
}
/**
 * Scrypt KDF from RFC 7914.
 * @param password - pass
 * @param salt - salt
 * @param opts - parameters
 * - `N` is cpu/mem work factor (power of 2 e.g. 2**18)
 * - `r` is block size (8 is common), fine-tunes sequential memory read size and performance
 * - `p` is parallelization factor (1 is common)
 * - `dkLen` is output key length in bytes e.g. 32.
 * - `asyncTick` - (default: 10) max time in ms for which async function can block execution
 * - `maxmem` - (default: `1024 ** 3 + 1024` aka 1GB+1KB). A limit that the app could use for scrypt
 * - `onProgress` - callback function that would be executed for progress report
 * @returns Derived key
 * @example
 * scrypt('password', 'salt', { N: 2**18, r: 8, p: 1, dkLen: 32 });
 */
function scrypt(password, salt, opts) {
    const { N, r, p, dkLen, blockSize32, V, B32, B, tmp, blockMixCb } = scryptInit(password, salt, opts);
    (0, utils_ts_1.swap32IfBE)(B32);
    for (let pi = 0; pi < p; pi++) {
        const Pi = blockSize32 * pi;
        for (let i = 0; i < blockSize32; i++)
            V[i] = B32[Pi + i]; // V[0] = B[i]
        for (let i = 0, pos = 0; i < N - 1; i++) {
            BlockMix(V, pos, V, (pos += blockSize32), r); // V[i] = BlockMix(V[i-1]);
            blockMixCb();
        }
        BlockMix(V, (N - 1) * blockSize32, B32, Pi, r); // Process last element
        blockMixCb();
        for (let i = 0; i < N; i++) {
            // First u32 of the last 64-byte block (u32 is LE)
            const j = B32[Pi + blockSize32 - 16] % N; // j = Integrify(X) % iterations
            for (let k = 0; k < blockSize32; k++)
                tmp[k] = B32[Pi + k] ^ V[j * blockSize32 + k]; // tmp = B ^ V[j]
            BlockMix(tmp, 0, B32, Pi, r); // B = BlockMix(B ^ V[j])
            blockMixCb();
        }
    }
    (0, utils_ts_1.swap32IfBE)(B32);
    return scryptOutput(password, dkLen, B, V, tmp);
}
/**
 * Scrypt KDF from RFC 7914. Async version.
 * @example
 * await scryptAsync('password', 'salt', { N: 2**18, r: 8, p: 1, dkLen: 32 });
 */
async function scryptAsync(password, salt, opts) {
    const { N, r, p, dkLen, blockSize32, V, B32, B, tmp, blockMixCb, asyncTick } = scryptInit(password, salt, opts);
    (0, utils_ts_1.swap32IfBE)(B32);
    for (let pi = 0; pi < p; pi++) {
        const Pi = blockSize32 * pi;
        for (let i = 0; i < blockSize32; i++)
            V[i] = B32[Pi + i]; // V[0] = B[i]
        let pos = 0;
        await (0, utils_ts_1.asyncLoop)(N - 1, asyncTick, () => {
            BlockMix(V, pos, V, (pos += blockSize32), r); // V[i] = BlockMix(V[i-1]);
            blockMixCb();
        });
        BlockMix(V, (N - 1) * blockSize32, B32, Pi, r); // Process last element
        blockMixCb();
        await (0, utils_ts_1.asyncLoop)(N, asyncTick, () => {
            // First u32 of the last 64-byte block (u32 is LE)
            const j = B32[Pi + blockSize32 - 16] % N; // j = Integrify(X) % iterations
            for (let k = 0; k < blockSize32; k++)
                tmp[k] = B32[Pi + k] ^ V[j * blockSize32 + k]; // tmp = B ^ V[j]
            BlockMix(tmp, 0, B32, Pi, r); // B = BlockMix(B ^ V[j])
            blockMixCb();
        });
    }
    (0, utils_ts_1.swap32IfBE)(B32);
    return scryptOutput(password, dkLen, B, V, tmp);
}
//# sourceMappingURL=scrypt.js.map
},
"noble/sha2"(module, exports, require, __dirname, process, Buffer) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sha512_224 = exports.sha512_256 = exports.sha384 = exports.sha512 = exports.sha224 = exports.sha256 = exports.SHA512_256 = exports.SHA512_224 = exports.SHA384 = exports.SHA512 = exports.SHA224 = exports.SHA256 = void 0;
/**
 * SHA2 hash function. A.k.a. sha256, sha384, sha512, sha512_224, sha512_256.
 * SHA256 is the fastest hash implementable in JS, even faster than Blake3.
 * Check out [RFC 4634](https://datatracker.ietf.org/doc/html/rfc4634) and
 * [FIPS 180-4](https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.180-4.pdf).
 * @module
 */
const _md_ts_1 = require("noble/_md");
const u64 = require("noble/_u64");
const utils_ts_1 = require("noble/utils");
/**
 * Round constants:
 * First 32 bits of fractional parts of the cube roots of the first 64 primes 2..311)
 */
// prettier-ignore
const SHA256_K = /* @__PURE__ */ Uint32Array.from([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);
/** Reusable temporary buffer. "W" comes straight from spec. */
const SHA256_W = /* @__PURE__ */ new Uint32Array(64);
class SHA256 extends _md_ts_1.HashMD {
    constructor(outputLen = 32) {
        super(64, outputLen, 8, false);
        // We cannot use array here since array allows indexing by variable
        // which means optimizer/compiler cannot use registers.
        this.A = _md_ts_1.SHA256_IV[0] | 0;
        this.B = _md_ts_1.SHA256_IV[1] | 0;
        this.C = _md_ts_1.SHA256_IV[2] | 0;
        this.D = _md_ts_1.SHA256_IV[3] | 0;
        this.E = _md_ts_1.SHA256_IV[4] | 0;
        this.F = _md_ts_1.SHA256_IV[5] | 0;
        this.G = _md_ts_1.SHA256_IV[6] | 0;
        this.H = _md_ts_1.SHA256_IV[7] | 0;
    }
    get() {
        const { A, B, C, D, E, F, G, H } = this;
        return [A, B, C, D, E, F, G, H];
    }
    // prettier-ignore
    set(A, B, C, D, E, F, G, H) {
        this.A = A | 0;
        this.B = B | 0;
        this.C = C | 0;
        this.D = D | 0;
        this.E = E | 0;
        this.F = F | 0;
        this.G = G | 0;
        this.H = H | 0;
    }
    process(view, offset) {
        // Extend the first 16 words into the remaining 48 words w[16..63] of the message schedule array
        for (let i = 0; i < 16; i++, offset += 4)
            SHA256_W[i] = view.getUint32(offset, false);
        for (let i = 16; i < 64; i++) {
            const W15 = SHA256_W[i - 15];
            const W2 = SHA256_W[i - 2];
            const s0 = (0, utils_ts_1.rotr)(W15, 7) ^ (0, utils_ts_1.rotr)(W15, 18) ^ (W15 >>> 3);
            const s1 = (0, utils_ts_1.rotr)(W2, 17) ^ (0, utils_ts_1.rotr)(W2, 19) ^ (W2 >>> 10);
            SHA256_W[i] = (s1 + SHA256_W[i - 7] + s0 + SHA256_W[i - 16]) | 0;
        }
        // Compression function main loop, 64 rounds
        let { A, B, C, D, E, F, G, H } = this;
        for (let i = 0; i < 64; i++) {
            const sigma1 = (0, utils_ts_1.rotr)(E, 6) ^ (0, utils_ts_1.rotr)(E, 11) ^ (0, utils_ts_1.rotr)(E, 25);
            const T1 = (H + sigma1 + (0, _md_ts_1.Chi)(E, F, G) + SHA256_K[i] + SHA256_W[i]) | 0;
            const sigma0 = (0, utils_ts_1.rotr)(A, 2) ^ (0, utils_ts_1.rotr)(A, 13) ^ (0, utils_ts_1.rotr)(A, 22);
            const T2 = (sigma0 + (0, _md_ts_1.Maj)(A, B, C)) | 0;
            H = G;
            G = F;
            F = E;
            E = (D + T1) | 0;
            D = C;
            C = B;
            B = A;
            A = (T1 + T2) | 0;
        }
        // Add the compressed chunk to the current hash value
        A = (A + this.A) | 0;
        B = (B + this.B) | 0;
        C = (C + this.C) | 0;
        D = (D + this.D) | 0;
        E = (E + this.E) | 0;
        F = (F + this.F) | 0;
        G = (G + this.G) | 0;
        H = (H + this.H) | 0;
        this.set(A, B, C, D, E, F, G, H);
    }
    roundClean() {
        (0, utils_ts_1.clean)(SHA256_W);
    }
    destroy() {
        this.set(0, 0, 0, 0, 0, 0, 0, 0);
        (0, utils_ts_1.clean)(this.buffer);
    }
}
exports.SHA256 = SHA256;
class SHA224 extends SHA256 {
    constructor() {
        super(28);
        this.A = _md_ts_1.SHA224_IV[0] | 0;
        this.B = _md_ts_1.SHA224_IV[1] | 0;
        this.C = _md_ts_1.SHA224_IV[2] | 0;
        this.D = _md_ts_1.SHA224_IV[3] | 0;
        this.E = _md_ts_1.SHA224_IV[4] | 0;
        this.F = _md_ts_1.SHA224_IV[5] | 0;
        this.G = _md_ts_1.SHA224_IV[6] | 0;
        this.H = _md_ts_1.SHA224_IV[7] | 0;
    }
}
exports.SHA224 = SHA224;
// SHA2-512 is slower than sha256 in js because u64 operations are slow.
// Round contants
// First 32 bits of the fractional parts of the cube roots of the first 80 primes 2..409
// prettier-ignore
const K512 = /* @__PURE__ */ (() => u64.split([
    '0x428a2f98d728ae22', '0x7137449123ef65cd', '0xb5c0fbcfec4d3b2f', '0xe9b5dba58189dbbc',
    '0x3956c25bf348b538', '0x59f111f1b605d019', '0x923f82a4af194f9b', '0xab1c5ed5da6d8118',
    '0xd807aa98a3030242', '0x12835b0145706fbe', '0x243185be4ee4b28c', '0x550c7dc3d5ffb4e2',
    '0x72be5d74f27b896f', '0x80deb1fe3b1696b1', '0x9bdc06a725c71235', '0xc19bf174cf692694',
    '0xe49b69c19ef14ad2', '0xefbe4786384f25e3', '0x0fc19dc68b8cd5b5', '0x240ca1cc77ac9c65',
    '0x2de92c6f592b0275', '0x4a7484aa6ea6e483', '0x5cb0a9dcbd41fbd4', '0x76f988da831153b5',
    '0x983e5152ee66dfab', '0xa831c66d2db43210', '0xb00327c898fb213f', '0xbf597fc7beef0ee4',
    '0xc6e00bf33da88fc2', '0xd5a79147930aa725', '0x06ca6351e003826f', '0x142929670a0e6e70',
    '0x27b70a8546d22ffc', '0x2e1b21385c26c926', '0x4d2c6dfc5ac42aed', '0x53380d139d95b3df',
    '0x650a73548baf63de', '0x766a0abb3c77b2a8', '0x81c2c92e47edaee6', '0x92722c851482353b',
    '0xa2bfe8a14cf10364', '0xa81a664bbc423001', '0xc24b8b70d0f89791', '0xc76c51a30654be30',
    '0xd192e819d6ef5218', '0xd69906245565a910', '0xf40e35855771202a', '0x106aa07032bbd1b8',
    '0x19a4c116b8d2d0c8', '0x1e376c085141ab53', '0x2748774cdf8eeb99', '0x34b0bcb5e19b48a8',
    '0x391c0cb3c5c95a63', '0x4ed8aa4ae3418acb', '0x5b9cca4f7763e373', '0x682e6ff3d6b2b8a3',
    '0x748f82ee5defb2fc', '0x78a5636f43172f60', '0x84c87814a1f0ab72', '0x8cc702081a6439ec',
    '0x90befffa23631e28', '0xa4506cebde82bde9', '0xbef9a3f7b2c67915', '0xc67178f2e372532b',
    '0xca273eceea26619c', '0xd186b8c721c0c207', '0xeada7dd6cde0eb1e', '0xf57d4f7fee6ed178',
    '0x06f067aa72176fba', '0x0a637dc5a2c898a6', '0x113f9804bef90dae', '0x1b710b35131c471b',
    '0x28db77f523047d84', '0x32caab7b40c72493', '0x3c9ebe0a15c9bebc', '0x431d67c49c100d4c',
    '0x4cc5d4becb3e42b6', '0x597f299cfc657e2a', '0x5fcb6fab3ad6faec', '0x6c44198c4a475817'
].map(n => BigInt(n))))();
const SHA512_Kh = /* @__PURE__ */ (() => K512[0])();
const SHA512_Kl = /* @__PURE__ */ (() => K512[1])();
// Reusable temporary buffers
const SHA512_W_H = /* @__PURE__ */ new Uint32Array(80);
const SHA512_W_L = /* @__PURE__ */ new Uint32Array(80);
class SHA512 extends _md_ts_1.HashMD {
    constructor(outputLen = 64) {
        super(128, outputLen, 16, false);
        // We cannot use array here since array allows indexing by variable
        // which means optimizer/compiler cannot use registers.
        // h -- high 32 bits, l -- low 32 bits
        this.Ah = _md_ts_1.SHA512_IV[0] | 0;
        this.Al = _md_ts_1.SHA512_IV[1] | 0;
        this.Bh = _md_ts_1.SHA512_IV[2] | 0;
        this.Bl = _md_ts_1.SHA512_IV[3] | 0;
        this.Ch = _md_ts_1.SHA512_IV[4] | 0;
        this.Cl = _md_ts_1.SHA512_IV[5] | 0;
        this.Dh = _md_ts_1.SHA512_IV[6] | 0;
        this.Dl = _md_ts_1.SHA512_IV[7] | 0;
        this.Eh = _md_ts_1.SHA512_IV[8] | 0;
        this.El = _md_ts_1.SHA512_IV[9] | 0;
        this.Fh = _md_ts_1.SHA512_IV[10] | 0;
        this.Fl = _md_ts_1.SHA512_IV[11] | 0;
        this.Gh = _md_ts_1.SHA512_IV[12] | 0;
        this.Gl = _md_ts_1.SHA512_IV[13] | 0;
        this.Hh = _md_ts_1.SHA512_IV[14] | 0;
        this.Hl = _md_ts_1.SHA512_IV[15] | 0;
    }
    // prettier-ignore
    get() {
        const { Ah, Al, Bh, Bl, Ch, Cl, Dh, Dl, Eh, El, Fh, Fl, Gh, Gl, Hh, Hl } = this;
        return [Ah, Al, Bh, Bl, Ch, Cl, Dh, Dl, Eh, El, Fh, Fl, Gh, Gl, Hh, Hl];
    }
    // prettier-ignore
    set(Ah, Al, Bh, Bl, Ch, Cl, Dh, Dl, Eh, El, Fh, Fl, Gh, Gl, Hh, Hl) {
        this.Ah = Ah | 0;
        this.Al = Al | 0;
        this.Bh = Bh | 0;
        this.Bl = Bl | 0;
        this.Ch = Ch | 0;
        this.Cl = Cl | 0;
        this.Dh = Dh | 0;
        this.Dl = Dl | 0;
        this.Eh = Eh | 0;
        this.El = El | 0;
        this.Fh = Fh | 0;
        this.Fl = Fl | 0;
        this.Gh = Gh | 0;
        this.Gl = Gl | 0;
        this.Hh = Hh | 0;
        this.Hl = Hl | 0;
    }
    process(view, offset) {
        // Extend the first 16 words into the remaining 64 words w[16..79] of the message schedule array
        for (let i = 0; i < 16; i++, offset += 4) {
            SHA512_W_H[i] = view.getUint32(offset);
            SHA512_W_L[i] = view.getUint32((offset += 4));
        }
        for (let i = 16; i < 80; i++) {
            // s0 := (w[i-15] rightrotate 1) xor (w[i-15] rightrotate 8) xor (w[i-15] rightshift 7)
            const W15h = SHA512_W_H[i - 15] | 0;
            const W15l = SHA512_W_L[i - 15] | 0;
            const s0h = u64.rotrSH(W15h, W15l, 1) ^ u64.rotrSH(W15h, W15l, 8) ^ u64.shrSH(W15h, W15l, 7);
            const s0l = u64.rotrSL(W15h, W15l, 1) ^ u64.rotrSL(W15h, W15l, 8) ^ u64.shrSL(W15h, W15l, 7);
            // s1 := (w[i-2] rightrotate 19) xor (w[i-2] rightrotate 61) xor (w[i-2] rightshift 6)
            const W2h = SHA512_W_H[i - 2] | 0;
            const W2l = SHA512_W_L[i - 2] | 0;
            const s1h = u64.rotrSH(W2h, W2l, 19) ^ u64.rotrBH(W2h, W2l, 61) ^ u64.shrSH(W2h, W2l, 6);
            const s1l = u64.rotrSL(W2h, W2l, 19) ^ u64.rotrBL(W2h, W2l, 61) ^ u64.shrSL(W2h, W2l, 6);
            // SHA256_W[i] = s0 + s1 + SHA256_W[i - 7] + SHA256_W[i - 16];
            const SUMl = u64.add4L(s0l, s1l, SHA512_W_L[i - 7], SHA512_W_L[i - 16]);
            const SUMh = u64.add4H(SUMl, s0h, s1h, SHA512_W_H[i - 7], SHA512_W_H[i - 16]);
            SHA512_W_H[i] = SUMh | 0;
            SHA512_W_L[i] = SUMl | 0;
        }
        let { Ah, Al, Bh, Bl, Ch, Cl, Dh, Dl, Eh, El, Fh, Fl, Gh, Gl, Hh, Hl } = this;
        // Compression function main loop, 80 rounds
        for (let i = 0; i < 80; i++) {
            // S1 := (e rightrotate 14) xor (e rightrotate 18) xor (e rightrotate 41)
            const sigma1h = u64.rotrSH(Eh, El, 14) ^ u64.rotrSH(Eh, El, 18) ^ u64.rotrBH(Eh, El, 41);
            const sigma1l = u64.rotrSL(Eh, El, 14) ^ u64.rotrSL(Eh, El, 18) ^ u64.rotrBL(Eh, El, 41);
            //const T1 = (H + sigma1 + Chi(E, F, G) + SHA256_K[i] + SHA256_W[i]) | 0;
            const CHIh = (Eh & Fh) ^ (~Eh & Gh);
            const CHIl = (El & Fl) ^ (~El & Gl);
            // T1 = H + sigma1 + Chi(E, F, G) + SHA512_K[i] + SHA512_W[i]
            // prettier-ignore
            const T1ll = u64.add5L(Hl, sigma1l, CHIl, SHA512_Kl[i], SHA512_W_L[i]);
            const T1h = u64.add5H(T1ll, Hh, sigma1h, CHIh, SHA512_Kh[i], SHA512_W_H[i]);
            const T1l = T1ll | 0;
            // S0 := (a rightrotate 28) xor (a rightrotate 34) xor (a rightrotate 39)
            const sigma0h = u64.rotrSH(Ah, Al, 28) ^ u64.rotrBH(Ah, Al, 34) ^ u64.rotrBH(Ah, Al, 39);
            const sigma0l = u64.rotrSL(Ah, Al, 28) ^ u64.rotrBL(Ah, Al, 34) ^ u64.rotrBL(Ah, Al, 39);
            const MAJh = (Ah & Bh) ^ (Ah & Ch) ^ (Bh & Ch);
            const MAJl = (Al & Bl) ^ (Al & Cl) ^ (Bl & Cl);
            Hh = Gh | 0;
            Hl = Gl | 0;
            Gh = Fh | 0;
            Gl = Fl | 0;
            Fh = Eh | 0;
            Fl = El | 0;
            ({ h: Eh, l: El } = u64.add(Dh | 0, Dl | 0, T1h | 0, T1l | 0));
            Dh = Ch | 0;
            Dl = Cl | 0;
            Ch = Bh | 0;
            Cl = Bl | 0;
            Bh = Ah | 0;
            Bl = Al | 0;
            const All = u64.add3L(T1l, sigma0l, MAJl);
            Ah = u64.add3H(All, T1h, sigma0h, MAJh);
            Al = All | 0;
        }
        // Add the compressed chunk to the current hash value
        ({ h: Ah, l: Al } = u64.add(this.Ah | 0, this.Al | 0, Ah | 0, Al | 0));
        ({ h: Bh, l: Bl } = u64.add(this.Bh | 0, this.Bl | 0, Bh | 0, Bl | 0));
        ({ h: Ch, l: Cl } = u64.add(this.Ch | 0, this.Cl | 0, Ch | 0, Cl | 0));
        ({ h: Dh, l: Dl } = u64.add(this.Dh | 0, this.Dl | 0, Dh | 0, Dl | 0));
        ({ h: Eh, l: El } = u64.add(this.Eh | 0, this.El | 0, Eh | 0, El | 0));
        ({ h: Fh, l: Fl } = u64.add(this.Fh | 0, this.Fl | 0, Fh | 0, Fl | 0));
        ({ h: Gh, l: Gl } = u64.add(this.Gh | 0, this.Gl | 0, Gh | 0, Gl | 0));
        ({ h: Hh, l: Hl } = u64.add(this.Hh | 0, this.Hl | 0, Hh | 0, Hl | 0));
        this.set(Ah, Al, Bh, Bl, Ch, Cl, Dh, Dl, Eh, El, Fh, Fl, Gh, Gl, Hh, Hl);
    }
    roundClean() {
        (0, utils_ts_1.clean)(SHA512_W_H, SHA512_W_L);
    }
    destroy() {
        (0, utils_ts_1.clean)(this.buffer);
        this.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    }
}
exports.SHA512 = SHA512;
class SHA384 extends SHA512 {
    constructor() {
        super(48);
        this.Ah = _md_ts_1.SHA384_IV[0] | 0;
        this.Al = _md_ts_1.SHA384_IV[1] | 0;
        this.Bh = _md_ts_1.SHA384_IV[2] | 0;
        this.Bl = _md_ts_1.SHA384_IV[3] | 0;
        this.Ch = _md_ts_1.SHA384_IV[4] | 0;
        this.Cl = _md_ts_1.SHA384_IV[5] | 0;
        this.Dh = _md_ts_1.SHA384_IV[6] | 0;
        this.Dl = _md_ts_1.SHA384_IV[7] | 0;
        this.Eh = _md_ts_1.SHA384_IV[8] | 0;
        this.El = _md_ts_1.SHA384_IV[9] | 0;
        this.Fh = _md_ts_1.SHA384_IV[10] | 0;
        this.Fl = _md_ts_1.SHA384_IV[11] | 0;
        this.Gh = _md_ts_1.SHA384_IV[12] | 0;
        this.Gl = _md_ts_1.SHA384_IV[13] | 0;
        this.Hh = _md_ts_1.SHA384_IV[14] | 0;
        this.Hl = _md_ts_1.SHA384_IV[15] | 0;
    }
}
exports.SHA384 = SHA384;
/**
 * Truncated SHA512/256 and SHA512/224.
 * SHA512_IV is XORed with 0xa5a5a5a5a5a5a5a5, then used as "intermediary" IV of SHA512/t.
 * Then t hashes string to produce result IV.
 * See `test/misc/sha2-gen-iv.js`.
 */
/** SHA512/224 IV */
const T224_IV = /* @__PURE__ */ Uint32Array.from([
    0x8c3d37c8, 0x19544da2, 0x73e19966, 0x89dcd4d6, 0x1dfab7ae, 0x32ff9c82, 0x679dd514, 0x582f9fcf,
    0x0f6d2b69, 0x7bd44da8, 0x77e36f73, 0x04c48942, 0x3f9d85a8, 0x6a1d36c8, 0x1112e6ad, 0x91d692a1,
]);
/** SHA512/256 IV */
const T256_IV = /* @__PURE__ */ Uint32Array.from([
    0x22312194, 0xfc2bf72c, 0x9f555fa3, 0xc84c64c2, 0x2393b86b, 0x6f53b151, 0x96387719, 0x5940eabd,
    0x96283ee2, 0xa88effe3, 0xbe5e1e25, 0x53863992, 0x2b0199fc, 0x2c85b8aa, 0x0eb72ddc, 0x81c52ca2,
]);
class SHA512_224 extends SHA512 {
    constructor() {
        super(28);
        this.Ah = T224_IV[0] | 0;
        this.Al = T224_IV[1] | 0;
        this.Bh = T224_IV[2] | 0;
        this.Bl = T224_IV[3] | 0;
        this.Ch = T224_IV[4] | 0;
        this.Cl = T224_IV[5] | 0;
        this.Dh = T224_IV[6] | 0;
        this.Dl = T224_IV[7] | 0;
        this.Eh = T224_IV[8] | 0;
        this.El = T224_IV[9] | 0;
        this.Fh = T224_IV[10] | 0;
        this.Fl = T224_IV[11] | 0;
        this.Gh = T224_IV[12] | 0;
        this.Gl = T224_IV[13] | 0;
        this.Hh = T224_IV[14] | 0;
        this.Hl = T224_IV[15] | 0;
    }
}
exports.SHA512_224 = SHA512_224;
class SHA512_256 extends SHA512 {
    constructor() {
        super(32);
        this.Ah = T256_IV[0] | 0;
        this.Al = T256_IV[1] | 0;
        this.Bh = T256_IV[2] | 0;
        this.Bl = T256_IV[3] | 0;
        this.Ch = T256_IV[4] | 0;
        this.Cl = T256_IV[5] | 0;
        this.Dh = T256_IV[6] | 0;
        this.Dl = T256_IV[7] | 0;
        this.Eh = T256_IV[8] | 0;
        this.El = T256_IV[9] | 0;
        this.Fh = T256_IV[10] | 0;
        this.Fl = T256_IV[11] | 0;
        this.Gh = T256_IV[12] | 0;
        this.Gl = T256_IV[13] | 0;
        this.Hh = T256_IV[14] | 0;
        this.Hl = T256_IV[15] | 0;
    }
}
exports.SHA512_256 = SHA512_256;
/**
 * SHA2-256 hash function from RFC 4634.
 *
 * It is the fastest JS hash, even faster than Blake3.
 * To break sha256 using birthday attack, attackers need to try 2^128 hashes.
 * BTC network is doing 2^70 hashes/sec (2^95 hashes/year) as per 2025.
 */
exports.sha256 = (0, utils_ts_1.createHasher)(() => new SHA256());
/** SHA2-224 hash function from RFC 4634 */
exports.sha224 = (0, utils_ts_1.createHasher)(() => new SHA224());
/** SHA2-512 hash function from RFC 4634. */
exports.sha512 = (0, utils_ts_1.createHasher)(() => new SHA512());
/** SHA2-384 hash function from RFC 4634. */
exports.sha384 = (0, utils_ts_1.createHasher)(() => new SHA384());
/**
 * SHA2-512/256 "truncated" hash function, with improved resistance to length extension attacks.
 * See the paper on [truncated SHA512](https://eprint.iacr.org/2010/548.pdf).
 */
exports.sha512_256 = (0, utils_ts_1.createHasher)(() => new SHA512_256());
/**
 * SHA2-512/224 "truncated" hash function, with improved resistance to length extension attacks.
 * See the paper on [truncated SHA512](https://eprint.iacr.org/2010/548.pdf).
 */
exports.sha512_224 = (0, utils_ts_1.createHasher)(() => new SHA512_224());
//# sourceMappingURL=sha2.js.map
},
"noble/utils"(module, exports, require, __dirname, process, Buffer) {
"use strict";
/**
 * Utilities for hex, bytes, CSPRNG.
 * @module
 */
/*! noble-hashes - MIT License (c) 2022 Paul Miller (paulmillr.com) */
Object.defineProperty(exports, "__esModule", { value: true });
exports.wrapXOFConstructorWithOpts = exports.wrapConstructorWithOpts = exports.wrapConstructor = exports.Hash = exports.nextTick = exports.swap32IfBE = exports.byteSwapIfBE = exports.swap8IfBE = exports.isLE = void 0;
exports.isBytes = isBytes;
exports.anumber = anumber;
exports.abytes = abytes;
exports.ahash = ahash;
exports.aexists = aexists;
exports.aoutput = aoutput;
exports.u8 = u8;
exports.u32 = u32;
exports.clean = clean;
exports.createView = createView;
exports.rotr = rotr;
exports.rotl = rotl;
exports.byteSwap = byteSwap;
exports.byteSwap32 = byteSwap32;
exports.bytesToHex = bytesToHex;
exports.hexToBytes = hexToBytes;
exports.asyncLoop = asyncLoop;
exports.utf8ToBytes = utf8ToBytes;
exports.bytesToUtf8 = bytesToUtf8;
exports.toBytes = toBytes;
exports.kdfInputToBytes = kdfInputToBytes;
exports.concatBytes = concatBytes;
exports.checkOpts = checkOpts;
exports.createHasher = createHasher;
exports.createOptHasher = createOptHasher;
exports.createXOFer = createXOFer;
exports.randomBytes = randomBytes;
// We use WebCrypto aka globalThis.crypto, which exists in browsers and node.js 16+.
// node.js versions earlier than v19 don't declare it in global scope.
// For node.js, package.json#exports field mapping rewrites import
// from `crypto` to `cryptoNode`, which imports native module.
// Makes the utils un-importable in browsers without a bundler.
// Once node.js 18 is deprecated (2025-04-30), we can just drop the import.
const crypto_1 = require("noble/crypto");
/** Checks if something is Uint8Array. Be careful: nodejs Buffer will return true. */
function isBytes(a) {
    return a instanceof Uint8Array || (ArrayBuffer.isView(a) && a.constructor.name === 'Uint8Array');
}
/** Asserts something is positive integer. */
function anumber(n) {
    if (!Number.isSafeInteger(n) || n < 0)
        throw new Error('positive integer expected, got ' + n);
}
/** Asserts something is Uint8Array. */
function abytes(b, ...lengths) {
    if (!isBytes(b))
        throw new Error('Uint8Array expected');
    if (lengths.length > 0 && !lengths.includes(b.length))
        throw new Error('Uint8Array expected of length ' + lengths + ', got length=' + b.length);
}
/** Asserts something is hash */
function ahash(h) {
    if (typeof h !== 'function' || typeof h.create !== 'function')
        throw new Error('Hash should be wrapped by utils.createHasher');
    anumber(h.outputLen);
    anumber(h.blockLen);
}
/** Asserts a hash instance has not been destroyed / finished */
function aexists(instance, checkFinished = true) {
    if (instance.destroyed)
        throw new Error('Hash instance has been destroyed');
    if (checkFinished && instance.finished)
        throw new Error('Hash#digest() has already been called');
}
/** Asserts output is properly-sized byte array */
function aoutput(out, instance) {
    abytes(out);
    const min = instance.outputLen;
    if (out.length < min) {
        throw new Error('digestInto() expects output buffer of length at least ' + min);
    }
}
/** Cast u8 / u16 / u32 to u8. */
function u8(arr) {
    return new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
}
/** Cast u8 / u16 / u32 to u32. */
function u32(arr) {
    return new Uint32Array(arr.buffer, arr.byteOffset, Math.floor(arr.byteLength / 4));
}
/** Zeroize a byte array. Warning: JS provides no guarantees. */
function clean(...arrays) {
    for (let i = 0; i < arrays.length; i++) {
        arrays[i].fill(0);
    }
}
/** Create DataView of an array for easy byte-level manipulation. */
function createView(arr) {
    return new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
}
/** The rotate right (circular right shift) operation for uint32 */
function rotr(word, shift) {
    return (word << (32 - shift)) | (word >>> shift);
}
/** The rotate left (circular left shift) operation for uint32 */
function rotl(word, shift) {
    return (word << shift) | ((word >>> (32 - shift)) >>> 0);
}
/** Is current platform little-endian? Most are. Big-Endian platform: IBM */
exports.isLE = (() => new Uint8Array(new Uint32Array([0x11223344]).buffer)[0] === 0x44)();
/** The byte swap operation for uint32 */
function byteSwap(word) {
    return (((word << 24) & 0xff000000) |
        ((word << 8) & 0xff0000) |
        ((word >>> 8) & 0xff00) |
        ((word >>> 24) & 0xff));
}
/** Conditionally byte swap if on a big-endian platform */
exports.swap8IfBE = exports.isLE
    ? (n) => n
    : (n) => byteSwap(n);
/** @deprecated */
exports.byteSwapIfBE = exports.swap8IfBE;
/** In place byte swap for Uint32Array */
function byteSwap32(arr) {
    for (let i = 0; i < arr.length; i++) {
        arr[i] = byteSwap(arr[i]);
    }
    return arr;
}
exports.swap32IfBE = exports.isLE
    ? (u) => u
    : byteSwap32;
// Built-in hex conversion https://caniuse.com/mdn-javascript_builtins_uint8array_fromhex
const hasHexBuiltin = /* @__PURE__ */ (() => 
// @ts-ignore
typeof Uint8Array.from([]).toHex === 'function' && typeof Uint8Array.fromHex === 'function')();
// Array where index 0xf0 (240) is mapped to string 'f0'
const hexes = /* @__PURE__ */ Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));
/**
 * Convert byte array to hex string. Uses built-in function, when available.
 * @example bytesToHex(Uint8Array.from([0xca, 0xfe, 0x01, 0x23])) // 'cafe0123'
 */
function bytesToHex(bytes) {
    abytes(bytes);
    // @ts-ignore
    if (hasHexBuiltin)
        return bytes.toHex();
    // pre-caching improves the speed 6x
    let hex = '';
    for (let i = 0; i < bytes.length; i++) {
        hex += hexes[bytes[i]];
    }
    return hex;
}
// We use optimized technique to convert hex string to byte array
const asciis = { _0: 48, _9: 57, A: 65, F: 70, a: 97, f: 102 };
function asciiToBase16(ch) {
    if (ch >= asciis._0 && ch <= asciis._9)
        return ch - asciis._0; // '2' => 50-48
    if (ch >= asciis.A && ch <= asciis.F)
        return ch - (asciis.A - 10); // 'B' => 66-(65-10)
    if (ch >= asciis.a && ch <= asciis.f)
        return ch - (asciis.a - 10); // 'b' => 98-(97-10)
    return;
}
/**
 * Convert hex string to byte array. Uses built-in function, when available.
 * @example hexToBytes('cafe0123') // Uint8Array.from([0xca, 0xfe, 0x01, 0x23])
 */
function hexToBytes(hex) {
    if (typeof hex !== 'string')
        throw new Error('hex string expected, got ' + typeof hex);
    // @ts-ignore
    if (hasHexBuiltin)
        return Uint8Array.fromHex(hex);
    const hl = hex.length;
    const al = hl / 2;
    if (hl % 2)
        throw new Error('hex string expected, got unpadded hex of length ' + hl);
    const array = new Uint8Array(al);
    for (let ai = 0, hi = 0; ai < al; ai++, hi += 2) {
        const n1 = asciiToBase16(hex.charCodeAt(hi));
        const n2 = asciiToBase16(hex.charCodeAt(hi + 1));
        if (n1 === undefined || n2 === undefined) {
            const char = hex[hi] + hex[hi + 1];
            throw new Error('hex string expected, got non-hex character "' + char + '" at index ' + hi);
        }
        array[ai] = n1 * 16 + n2; // multiply first octet, e.g. 'a3' => 10*16+3 => 160 + 3 => 163
    }
    return array;
}
/**
 * There is no setImmediate in browser and setTimeout is slow.
 * Call of async fn will return Promise, which will be fullfiled only on
 * next scheduler queue processing step and this is exactly what we need.
 */
const nextTick = async () => { };
exports.nextTick = nextTick;
/** Returns control to thread each 'tick' ms to avoid blocking. */
async function asyncLoop(iters, tick, cb) {
    let ts = Date.now();
    for (let i = 0; i < iters; i++) {
        cb(i);
        // Date.now() is not monotonic, so in case if clock goes backwards we return return control too
        const diff = Date.now() - ts;
        if (diff >= 0 && diff < tick)
            continue;
        await (0, exports.nextTick)();
        ts += diff;
    }
}
/**
 * Converts string to bytes using UTF8 encoding.
 * @example utf8ToBytes('abc') // Uint8Array.from([97, 98, 99])
 */
function utf8ToBytes(str) {
    if (typeof str !== 'string')
        throw new Error('string expected');
    return new Uint8Array(new TextEncoder().encode(str)); // https://bugzil.la/1681809
}
/**
 * Converts bytes to string using UTF8 encoding.
 * @example bytesToUtf8(Uint8Array.from([97, 98, 99])) // 'abc'
 */
function bytesToUtf8(bytes) {
    return new TextDecoder().decode(bytes);
}
/**
 * Normalizes (non-hex) string or Uint8Array to Uint8Array.
 * Warning: when Uint8Array is passed, it would NOT get copied.
 * Keep in mind for future mutable operations.
 */
function toBytes(data) {
    if (typeof data === 'string')
        data = utf8ToBytes(data);
    abytes(data);
    return data;
}
/**
 * Helper for KDFs: consumes uint8array or string.
 * When string is passed, does utf8 decoding, using TextDecoder.
 */
function kdfInputToBytes(data) {
    if (typeof data === 'string')
        data = utf8ToBytes(data);
    abytes(data);
    return data;
}
/** Copies several Uint8Arrays into one. */
function concatBytes(...arrays) {
    let sum = 0;
    for (let i = 0; i < arrays.length; i++) {
        const a = arrays[i];
        abytes(a);
        sum += a.length;
    }
    const res = new Uint8Array(sum);
    for (let i = 0, pad = 0; i < arrays.length; i++) {
        const a = arrays[i];
        res.set(a, pad);
        pad += a.length;
    }
    return res;
}
function checkOpts(defaults, opts) {
    if (opts !== undefined && {}.toString.call(opts) !== '[object Object]')
        throw new Error('options should be object or undefined');
    const merged = Object.assign(defaults, opts);
    return merged;
}
/** For runtime check if class implements interface */
class Hash {
}
exports.Hash = Hash;
/** Wraps hash function, creating an interface on top of it */
function createHasher(hashCons) {
    const hashC = (msg) => hashCons().update(toBytes(msg)).digest();
    const tmp = hashCons();
    hashC.outputLen = tmp.outputLen;
    hashC.blockLen = tmp.blockLen;
    hashC.create = () => hashCons();
    return hashC;
}
function createOptHasher(hashCons) {
    const hashC = (msg, opts) => hashCons(opts).update(toBytes(msg)).digest();
    const tmp = hashCons({});
    hashC.outputLen = tmp.outputLen;
    hashC.blockLen = tmp.blockLen;
    hashC.create = (opts) => hashCons(opts);
    return hashC;
}
function createXOFer(hashCons) {
    const hashC = (msg, opts) => hashCons(opts).update(toBytes(msg)).digest();
    const tmp = hashCons({});
    hashC.outputLen = tmp.outputLen;
    hashC.blockLen = tmp.blockLen;
    hashC.create = (opts) => hashCons(opts);
    return hashC;
}
exports.wrapConstructor = createHasher;
exports.wrapConstructorWithOpts = createOptHasher;
exports.wrapXOFConstructorWithOpts = createXOFer;
/** Cryptographically secure PRNG. Uses internal OS-level `crypto.getRandomValues`. */
function randomBytes(bytesLength = 32) {
    if (crypto_1.crypto && typeof crypto_1.crypto.getRandomValues === 'function') {
        return crypto_1.crypto.getRandomValues(new Uint8Array(bytesLength));
    }
    // Legacy Node.js compatibility
    if (crypto_1.crypto && typeof crypto_1.crypto.randomBytes === 'function') {
        return Uint8Array.from(crypto_1.crypto.randomBytes(bytesLength));
    }
    throw new Error('crypto.getRandomValues must be defined');
}
//# sourceMappingURL=utils.js.map
},
"noble/_assert"(module, exports, require, __dirname, process, Buffer) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.aoutput = exports.anumber = exports.aexists = exports.abytes = void 0;
/**
 * Internal assertion helpers.
 * @module
 * @deprecated
 */
const utils_ts_1 = require("noble/utils");
/** @deprecated Use import from `noble/hashes/utils` module */
exports.abytes = utils_ts_1.abytes;
/** @deprecated Use import from `noble/hashes/utils` module */
exports.aexists = utils_ts_1.aexists;
/** @deprecated Use import from `noble/hashes/utils` module */
exports.anumber = utils_ts_1.anumber;
/** @deprecated Use import from `noble/hashes/utils` module */
exports.aoutput = utils_ts_1.aoutput;
//# sourceMappingURL=_assert.js.map
},
"noble/_md"(module, exports, require, __dirname, process, Buffer) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SHA512_IV = exports.SHA384_IV = exports.SHA224_IV = exports.SHA256_IV = exports.HashMD = void 0;
exports.setBigUint64 = setBigUint64;
exports.Chi = Chi;
exports.Maj = Maj;
/**
 * Internal Merkle-Damgard hash utils.
 * @module
 */
const utils_ts_1 = require("noble/utils");
/** Polyfill for Safari 14. https://caniuse.com/mdn-javascript_builtins_dataview_setbiguint64 */
function setBigUint64(view, byteOffset, value, isLE) {
    if (typeof view.setBigUint64 === 'function')
        return view.setBigUint64(byteOffset, value, isLE);
    const _32n = BigInt(32);
    const _u32_max = BigInt(0xffffffff);
    const wh = Number((value >> _32n) & _u32_max);
    const wl = Number(value & _u32_max);
    const h = isLE ? 4 : 0;
    const l = isLE ? 0 : 4;
    view.setUint32(byteOffset + h, wh, isLE);
    view.setUint32(byteOffset + l, wl, isLE);
}
/** Choice: a ? b : c */
function Chi(a, b, c) {
    return (a & b) ^ (~a & c);
}
/** Majority function, true if any two inputs is true. */
function Maj(a, b, c) {
    return (a & b) ^ (a & c) ^ (b & c);
}
/**
 * Merkle-Damgard hash construction base class.
 * Could be used to create MD5, RIPEMD, SHA1, SHA2.
 */
class HashMD extends utils_ts_1.Hash {
    constructor(blockLen, outputLen, padOffset, isLE) {
        super();
        this.finished = false;
        this.length = 0;
        this.pos = 0;
        this.destroyed = false;
        this.blockLen = blockLen;
        this.outputLen = outputLen;
        this.padOffset = padOffset;
        this.isLE = isLE;
        this.buffer = new Uint8Array(blockLen);
        this.view = (0, utils_ts_1.createView)(this.buffer);
    }
    update(data) {
        (0, utils_ts_1.aexists)(this);
        data = (0, utils_ts_1.toBytes)(data);
        (0, utils_ts_1.abytes)(data);
        const { view, buffer, blockLen } = this;
        const len = data.length;
        for (let pos = 0; pos < len;) {
            const take = Math.min(blockLen - this.pos, len - pos);
            // Fast path: we have at least one block in input, cast it to view and process
            if (take === blockLen) {
                const dataView = (0, utils_ts_1.createView)(data);
                for (; blockLen <= len - pos; pos += blockLen)
                    this.process(dataView, pos);
                continue;
            }
            buffer.set(data.subarray(pos, pos + take), this.pos);
            this.pos += take;
            pos += take;
            if (this.pos === blockLen) {
                this.process(view, 0);
                this.pos = 0;
            }
        }
        this.length += data.length;
        this.roundClean();
        return this;
    }
    digestInto(out) {
        (0, utils_ts_1.aexists)(this);
        (0, utils_ts_1.aoutput)(out, this);
        this.finished = true;
        // Padding
        // We can avoid allocation of buffer for padding completely if it
        // was previously not allocated here. But it won't change performance.
        const { buffer, view, blockLen, isLE } = this;
        let { pos } = this;
        // append the bit '1' to the message
        buffer[pos++] = 0b10000000;
        (0, utils_ts_1.clean)(this.buffer.subarray(pos));
        // we have less than padOffset left in buffer, so we cannot put length in
        // current block, need process it and pad again
        if (this.padOffset > blockLen - pos) {
            this.process(view, 0);
            pos = 0;
        }
        // Pad until full block byte with zeros
        for (let i = pos; i < blockLen; i++)
            buffer[i] = 0;
        // Note: sha512 requires length to be 128bit integer, but length in JS will overflow before that
        // You need to write around 2 exabytes (u64_max / 8 / (1024**6)) for this to happen.
        // So we just write lowest 64 bits of that value.
        setBigUint64(view, blockLen - 8, BigInt(this.length * 8), isLE);
        this.process(view, 0);
        const oview = (0, utils_ts_1.createView)(out);
        const len = this.outputLen;
        // NOTE: we do division by 4 later, which should be fused in single op with modulo by JIT
        if (len % 4)
            throw new Error('_sha2: outputLen should be aligned to 32bit');
        const outLen = len / 4;
        const state = this.get();
        if (outLen > state.length)
            throw new Error('_sha2: outputLen bigger than state');
        for (let i = 0; i < outLen; i++)
            oview.setUint32(4 * i, state[i], isLE);
    }
    digest() {
        const { buffer, outputLen } = this;
        this.digestInto(buffer);
        const res = buffer.slice(0, outputLen);
        this.destroy();
        return res;
    }
    _cloneInto(to) {
        to || (to = new this.constructor());
        to.set(...this.get());
        const { blockLen, buffer, length, finished, destroyed, pos } = this;
        to.destroyed = destroyed;
        to.finished = finished;
        to.length = length;
        to.pos = pos;
        if (length % blockLen)
            to.buffer.set(buffer);
        return to;
    }
    clone() {
        return this._cloneInto();
    }
}
exports.HashMD = HashMD;
/**
 * Initial SHA-2 state: fractional parts of square roots of first 16 primes 2..53.
 * Check out `test/misc/sha2-gen-iv.js` for recomputation guide.
 */
/** Initial SHA256 state. Bits 0..32 of frac part of sqrt of primes 2..19 */
exports.SHA256_IV = Uint32Array.from([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);
/** Initial SHA224 state. Bits 32..64 of frac part of sqrt of primes 23..53 */
exports.SHA224_IV = Uint32Array.from([
    0xc1059ed8, 0x367cd507, 0x3070dd17, 0xf70e5939, 0xffc00b31, 0x68581511, 0x64f98fa7, 0xbefa4fa4,
]);
/** Initial SHA384 state. Bits 0..64 of frac part of sqrt of primes 23..53 */
exports.SHA384_IV = Uint32Array.from([
    0xcbbb9d5d, 0xc1059ed8, 0x629a292a, 0x367cd507, 0x9159015a, 0x3070dd17, 0x152fecd8, 0xf70e5939,
    0x67332667, 0xffc00b31, 0x8eb44a87, 0x68581511, 0xdb0c2e0d, 0x64f98fa7, 0x47b5481d, 0xbefa4fa4,
]);
/** Initial SHA512 state. Bits 0..64 of frac part of sqrt of primes 2..19 */
exports.SHA512_IV = Uint32Array.from([
    0x6a09e667, 0xf3bcc908, 0xbb67ae85, 0x84caa73b, 0x3c6ef372, 0xfe94f82b, 0xa54ff53a, 0x5f1d36f1,
    0x510e527f, 0xade682d1, 0x9b05688c, 0x2b3e6c1f, 0x1f83d9ab, 0xfb41bd6b, 0x5be0cd19, 0x137e2179,
]);
//# sourceMappingURL=_md.js.map
},
"noble/_u64"(module, exports, require, __dirname, process, Buffer) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toBig = exports.shrSL = exports.shrSH = exports.rotrSL = exports.rotrSH = exports.rotrBL = exports.rotrBH = exports.rotr32L = exports.rotr32H = exports.rotlSL = exports.rotlSH = exports.rotlBL = exports.rotlBH = exports.add5L = exports.add5H = exports.add4L = exports.add4H = exports.add3L = exports.add3H = void 0;
exports.add = add;
exports.fromBig = fromBig;
exports.split = split;
/**
 * Internal helpers for u64. BigUint64Array is too slow as per 2025, so we implement it using Uint32Array.
 * @todo re-check https://issues.chromium.org/issues/42212588
 * @module
 */
const U32_MASK64 = /* @__PURE__ */ BigInt(2 ** 32 - 1);
const _32n = /* @__PURE__ */ BigInt(32);
function fromBig(n, le = false) {
    if (le)
        return { h: Number(n & U32_MASK64), l: Number((n >> _32n) & U32_MASK64) };
    return { h: Number((n >> _32n) & U32_MASK64) | 0, l: Number(n & U32_MASK64) | 0 };
}
function split(lst, le = false) {
    const len = lst.length;
    let Ah = new Uint32Array(len);
    let Al = new Uint32Array(len);
    for (let i = 0; i < len; i++) {
        const { h, l } = fromBig(lst[i], le);
        [Ah[i], Al[i]] = [h, l];
    }
    return [Ah, Al];
}
const toBig = (h, l) => (BigInt(h >>> 0) << _32n) | BigInt(l >>> 0);
exports.toBig = toBig;
// for Shift in [0, 32)
const shrSH = (h, _l, s) => h >>> s;
exports.shrSH = shrSH;
const shrSL = (h, l, s) => (h << (32 - s)) | (l >>> s);
exports.shrSL = shrSL;
// Right rotate for Shift in [1, 32)
const rotrSH = (h, l, s) => (h >>> s) | (l << (32 - s));
exports.rotrSH = rotrSH;
const rotrSL = (h, l, s) => (h << (32 - s)) | (l >>> s);
exports.rotrSL = rotrSL;
// Right rotate for Shift in (32, 64), NOTE: 32 is special case.
const rotrBH = (h, l, s) => (h << (64 - s)) | (l >>> (s - 32));
exports.rotrBH = rotrBH;
const rotrBL = (h, l, s) => (h >>> (s - 32)) | (l << (64 - s));
exports.rotrBL = rotrBL;
// Right rotate for shift===32 (just swaps l&h)
const rotr32H = (_h, l) => l;
exports.rotr32H = rotr32H;
const rotr32L = (h, _l) => h;
exports.rotr32L = rotr32L;
// Left rotate for Shift in [1, 32)
const rotlSH = (h, l, s) => (h << s) | (l >>> (32 - s));
exports.rotlSH = rotlSH;
const rotlSL = (h, l, s) => (l << s) | (h >>> (32 - s));
exports.rotlSL = rotlSL;
// Left rotate for Shift in (32, 64), NOTE: 32 is special case.
const rotlBH = (h, l, s) => (l << (s - 32)) | (h >>> (64 - s));
exports.rotlBH = rotlBH;
const rotlBL = (h, l, s) => (h << (s - 32)) | (l >>> (64 - s));
exports.rotlBL = rotlBL;
// JS uses 32-bit signed integers for bitwise operations which means we cannot
// simple take carry out of low bit sum by shift, we need to use division.
function add(Ah, Al, Bh, Bl) {
    const l = (Al >>> 0) + (Bl >>> 0);
    return { h: (Ah + Bh + ((l / 2 ** 32) | 0)) | 0, l: l | 0 };
}
// Addition with more than 2 elements
const add3L = (Al, Bl, Cl) => (Al >>> 0) + (Bl >>> 0) + (Cl >>> 0);
exports.add3L = add3L;
const add3H = (low, Ah, Bh, Ch) => (Ah + Bh + Ch + ((low / 2 ** 32) | 0)) | 0;
exports.add3H = add3H;
const add4L = (Al, Bl, Cl, Dl) => (Al >>> 0) + (Bl >>> 0) + (Cl >>> 0) + (Dl >>> 0);
exports.add4L = add4L;
const add4H = (low, Ah, Bh, Ch, Dh) => (Ah + Bh + Ch + Dh + ((low / 2 ** 32) | 0)) | 0;
exports.add4H = add4H;
const add5L = (Al, Bl, Cl, Dl, El) => (Al >>> 0) + (Bl >>> 0) + (Cl >>> 0) + (Dl >>> 0) + (El >>> 0);
exports.add5L = add5L;
const add5H = (low, Ah, Bh, Ch, Dh, Eh) => (Ah + Bh + Ch + Dh + Eh + ((low / 2 ** 32) | 0)) | 0;
exports.add5H = add5H;
// prettier-ignore
const u64 = {
    fromBig, split, toBig,
    shrSH, shrSL,
    rotrSH, rotrSL, rotrBH, rotrBL,
    rotr32H, rotr32L,
    rotlSH, rotlSL, rotlBH, rotlBL,
    add, add3L, add3H, add4L, add4H, add5H, add5L,
};
exports.default = u64;
//# sourceMappingURL=_u64.js.map
},
"node-no-navegador"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Faz as vezes das partes do Node que o sistema usa, para as mesmas regras de src/ rodarem no navegador.
// Só entra na demonstração do GitHub Pages. O sistema de verdade usa o Node e não passa por aqui.
const { scrypt } = require('noble/scrypt');
const { sha256 } = require('noble/sha2');

const alfabeto64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
class Bytes extends Uint8Array {
  toString(formato = 'utf8') {
    if (formato === 'hex') return Array.from(this, (b) => b.toString(16).padStart(2, '0')).join('');
    if (formato === 'base64url') {
      let s = '';
      for (let i = 0; i < this.length; i += 3) {
        const n = (this[i] << 16) | ((this[i + 1] || 0) << 8) | (this[i + 2] || 0);
        s += alfabeto64[n >> 18] + alfabeto64[(n >> 12) & 63] + (i + 1 < this.length ? alfabeto64[(n >> 6) & 63] : '') + (i + 2 < this.length ? alfabeto64[n & 63] : '');
      }
      return s;
    }
    return new TextDecoder().decode(this);
  }
}
const Memoria = {
  from(v, formato) {
    if (formato === 'hex') return Bytes.from(String(v).match(/../g) || [], (h) => parseInt(h, 16));
    return typeof v === 'string' ? new Bytes(new TextEncoder().encode(v)) : new Bytes(v);
  },
};
const crypto = {
  randomBytes: (n) => globalThis.crypto.getRandomValues(new Bytes(n)),
  randomInt: (a, b) => a + Math.floor((globalThis.crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * (b - a)),
  randomUUID: () => globalThis.crypto.randomUUID(),
  // Mesmos parâmetros padrão do Node: N=16384, r=8, p=1.
  scryptSync: (senha, sal, tamanho) => new Bytes(scrypt(String(senha), String(sal), { N: 16384, r: 8, p: 1, dkLen: tamanho })),
  createHash: () => { let t = ''; return { update(x) { t += x; return this; }, digest: (f) => new Bytes(sha256(t)).toString(f) }; },
  timingSafeEqual: (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; },
};

const path = {
  normalize(p) {
    const partes = [];
    for (const x of p.split('/')) { if (x === '..') partes.pop(); else if (x && x !== '.') partes.push(x); }
    return (p[0] === '/' ? '/' : '') + partes.join('/');
  },
  join: (...p) => path.normalize(p.filter(Boolean).join('/')),
  dirname: (p) => p.replace(/\/[^/]*$/, '') || '/',
  basename: (p, ext) => { const b = p.split('/').pop(); return ext && b.endsWith(ext) ? b.slice(0, -ext.length) : b; },
  extname: (p) => (p.match(/\.[^./]+$/) || [''])[0],
  isAbsolute: (p) => p[0] === '/',
};

// ---------- Banco: node:sqlite por cima do sql.js ----------
// Existe um banco só, guardado em `estado`. Abrir de novo devolve o mesmo; fechar não faz nada.
const estado = { SQL: null, banco: null, copias: [], lerArquivo: null, atender: null };
const valores = (a) => {
  if (a.length === 1 && a[0] && typeof a[0] === 'object' && !(a[0] instanceof Uint8Array)) {
    return Object.fromEntries(Object.entries(a[0]).flatMap(([k, v]) => [[':' + k, v], ['$' + k, v], ['@' + k, v]]));
  }
  if (a.some((v) => v === undefined)) throw new TypeError('Valor indefinido enviado ao banco.');
  return a;
};
class Consulta {
  constructor(sql) { this.sql = sql; estado.banco.prepare(sql).free(); }
  usar(a, fn) { const s = estado.banco.prepare(this.sql); try { s.bind(valores(a)); return fn(s); } finally { s.free(); } }
  get(...a) { return this.usar(a, (s) => (s.step() ? s.getAsObject() : undefined)); }
  all(...a) { return this.usar(a, (s) => { const l = []; while (s.step()) l.push(s.getAsObject()); return l; }); }
  run(...a) {
    this.usar(a, (s) => { while (s.step()); });
    return { changes: estado.banco.getRowsModified(), lastInsertRowid: estado.banco.exec('SELECT last_insert_rowid()')[0].values[0][0] };
  }
}
class DatabaseSync {
  prepare(sql) { return new Consulta(sql); }
  exec(sql) {
    const copia = /^VACUUM INTO '(.+)'$/.exec(sql.trim());
    // Na demonstração a cópia aparece na lista, mas não há pasta onde gravar o arquivo.
    if (copia) { estado.copias.push({ nome: path.basename(copia[1]), data: new Date().toISOString(), tamanho: estado.tamanho || 0 }); return; }
    estado.banco.exec(sql.replace(/PRAGMA journal_mode\s*=\s*WAL;/g, ''));
  }
  close() {}
}

const fs = {
  mkdirSync() {},
  existsSync: () => true,
  readdirSync: () => estado.copias.map((c) => c.nome),
  statSync: (p) => { const c = estado.copias.find((x) => x.nome === path.basename(p)); return { mtime: new Date(c.data), size: c.tamanho }; },
  readFile: (p, volta) => { estado.lerArquivo(path.basename(p)).then((d) => volta(null, d), volta); },
};
const http = { createServer: (fn) => { estado.atender = fn; return { listen: (p, h, volta) => volta(), address: () => ({ port: 443 }), close: (f) => f() }; } };
const os = { networkInterfaces: () => ({}) };

module.exports = { estado, DatabaseSync, Buffer: Memoria, modulos: { 'node:crypto': crypto, 'node:path': path, 'node:fs': fs, 'node:http': http, 'node:os': os, 'node:sqlite': { DatabaseSync } } };

},
"servidor-no-navegador"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Service worker da demonstração: atende os endereços do sistema dentro do navegador de quem visita.
// Cada navegador tem o seu próprio banco, com dados fictícios. Nada é enviado para a internet.
const { estado, DatabaseSync } = require('node-no-navegador');
const processo = require('processo');
const BASE = new URL(self.registration.scope).pathname; // termina com /
const ENDERECO = self.location.origin + BASE.slice(0, -1);
const VALIDADE = 12 * 3600 * 1000; // sem uso por 12 horas, a demonstração recomeça com dados frescos
const canal = new BroadcastChannel('kl-demonstracao');

// ---------- Guarda do banco no próprio navegador ----------
const idb = new Promise((ok, falha) => {
  const p = indexedDB.open('kamarote-demonstracao', 1);
  p.onupgradeneeded = () => p.result.createObjectStore('guardado');
  p.onsuccess = () => ok(p.result); p.onerror = () => falha(p.error);
});
const guardado = async (modo, fn) => {
  const t = (await idb).transaction('guardado', modo), r = fn(t.objectStore('guardado'));
  return new Promise((ok, falha) => { t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => falha(t.error); });
};
let biscoitos = {}, alteracoes = 0;
const total = () => estado.banco.exec('SELECT total_changes()')[0].values[0][0];
function usarBanco(bytes) { estado.banco = new estado.SQL.Database(bytes); estado.banco.exec('PRAGMA foreign_keys = ON'); estado.tamanho = bytes.length; }
async function salvar(forcar) {
  if (!forcar && total() === alteracoes) return;
  const bytes = estado.banco.export(); // exportar reabre o banco e desliga as chaves estrangeiras
  estado.banco.exec('PRAGMA foreign_keys = ON');
  estado.tamanho = bytes.length;
  alteracoes = total();
  await guardado('readwrite', (g) => g.put({ bytes, biscoitos, copias: estado.copias, uso: Date.now() }, 'atual'));
}

// ---------- Dados fictícios trazidos para o dia de hoje ----------
function trazerParaHoje() {
  const um = (sql) => estado.banco.exec(sql)[0].values[0][0];
  const meiaNoite = (ms) => { const d = new Date(ms); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  const dias = Math.round((meiaNoite(Date.now()) - meiaNoite(Date.parse(um('SELECT MAX(criado_em) FROM pedidos')))) / 86400000);
  if (dias > 0) {
    estado.banco.exec('BEGIN');
    for (const [tabela] of estado.banco.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")[0].values) {
      for (const [, coluna, tipo] of estado.banco.exec(`PRAGMA table_info(${tabela})`)[0].values) {
        if (tipo === 'TEXT') estado.banco.exec(`UPDATE ${tabela} SET ${coluna} = date(substr(${coluna}, 1, 10), '+${dias} days') || substr(${coluna}, 11) WHERE ${coluna} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]*'`);
      }
    }
    estado.banco.exec('COMMIT');
  }
  processo.argv = ['', '', '/dados/demonstracao.db'];
  try { require('../ferramentas/trazer-turno'); } catch (e) { if (e !== processo.SAIDA) throw e; }
  estado.copias = [];
}

// ---------- Partida ----------
let pronto = null;
async function partir(limpar) {
  estado.lerArquivo = async (nome) => {
    const r = await fetch(BASE + (nome.endsWith('.html') ? 'telas/' : 'static/') + nome);
    if (!r.ok) throw new Error('Arquivo não encontrado: ' + nome);
    return new Uint8Array(await r.arrayBuffer());
  };
  const baixar = async (u) => { const r = await fetch(BASE + u); if (!r.ok) throw new Error('Falha ao baixar ' + u); return r.arrayBuffer(); };
  if (!estado.SQL) estado.SQL = await initSqlJs({ wasmBinary: await baixar('sql-wasm.wasm') });
  const antes = limpar ? null : await guardado('readonly', (g) => g.get('atual'));
  if (antes && Date.now() - antes.uso < VALIDADE) {
    usarBanco(antes.bytes); biscoitos = antes.biscoitos; estado.copias = antes.copias; alteracoes = total();
  } else {
    usarBanco(new Uint8Array(await baixar('demonstracao.db')));
    biscoitos = {};
    trazerParaHoje();
    await salvar(true);
  }
  if (!estado.atender) {
    processo.env.KL_ENDERECO = ENDERECO;
    const { iniciar } = require('../src/server');
    await iniciar({ arquivo: '/dados/demonstracao.db', silencioso: false });
    // Faz o papel da conexão ao vivo: cada aviso do sistema vai para todas as telas abertas.
    chamar({ metodo: 'GET', url: '/api/eventos', aoEscrever: (t) => { const m = /data: (\d+)/.exec(t); if (m) canal.postMessage(m[1]); } });
  }
}
const garantir = () => (pronto ||= partir().catch((e) => { pronto = null; throw e; }));

// ---------- Pedido e resposta no formato do Node ----------
function chamar({ metodo, url, corpo = '', aoEscrever }) {
  return new Promise((ok, falha) => {
    const ouvintes = {}, cab = {};
    const req = {
      method: metodo, url, socket: { remoteAddress: 'este navegador' }, destroy() {},
      headers: { host: self.location.host, cookie: Object.entries(biscoitos).map(([k, v]) => `${k}=${v}`).join('; '), 'user-agent': self.navigator.userAgent, ...(corpo ? { 'content-type': 'application/json', 'content-length': String(corpo.length) } : {}) },
      on(nome, fn) { ouvintes[nome] = fn; if (nome === 'end') queueMicrotask(() => { if (corpo) ouvintes.data(corpo); fn(); }); },
    };
    const res = {
      status: 200, writableEnded: false,
      setHeader: (k, v) => { cab[k.toLowerCase()] = v; }, getHeader: (k) => cab[k.toLowerCase()],
      writeHead(s, h = {}) { this.status = s; for (const [k, v] of Object.entries(h)) cab[k.toLowerCase()] = v; },
      write: (t) => aoEscrever?.(t),
      end(dados) {
        this.writableEnded = true;
        for (const c of cab['set-cookie'] || []) {
          const [, nome, valor, idade] = /^([^=]+)=([^;]*).*Max-Age=(\d+)/.exec(c);
          if (Number(idade)) biscoitos[nome] = valor; else delete biscoitos[nome];
        }
        delete cab['set-cookie'];
        ok({ status: this.status, cab, dados });
      },
    };
    Promise.resolve(estado.atender(req, res)).catch(falha);
  });
}

// Um pedido por vez, como no servidor: o banco é gravado antes de a resposta sair.
let fila = Promise.resolve();
const emFila = (fn) => { const p = fila.then(fn); fila = p.catch(() => {}); return p; };

async function atender(request, caminho, busca) {
  await garantir();
  const corpo = request.method === 'GET' ? '' : await request.text();
  return emFila(async () => {
    if (caminho === '/reiniciar') { await partir(true); canal.postMessage(String(Date.now())); return Response.redirect(BASE, 302); }
    const antes = JSON.stringify(biscoitos);
    const r = await chamar({ metodo: request.method, url: caminho + busca, corpo });
    await salvar(JSON.stringify(biscoitos) !== antes);
    if (r.status === 302) return Response.redirect(BASE.slice(0, -1) + r.cab.location, 302);
    // A folha de QR é montada pelo servidor, com endereços da raiz.
    const html = typeof r.dados === 'string' && String(r.cab['content-type']).startsWith('text/html');
    const dados = html ? r.dados.replace(/(href|src|action)="\/(?!\/)/g, `$1="${BASE}`) : r.dados;
    return new Response(r.status === 204 ? null : dados, { status: r.status, headers: r.cab });
  });
}

self.addEventListener('install', (e) => e.waitUntil(garantir().then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin || !u.pathname.startsWith(BASE)) return;
  const caminho = u.pathname.slice(BASE.length - 1);
  // Arquivos prontos vêm direto do GitHub Pages.
  if (caminho.startsWith('/static/') || /^\/(sw\.js|abrir\.js|sql-wasm\.wasm|demonstracao\.db)$/.test(caminho)) return;
  e.respondWith(atender(e.request, caminho, u.search).catch((erro) => {
    console.error(erro);
    return new Response(JSON.stringify({ erro: 'A demonstração falhou neste navegador: ' + erro.message }), { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }));
});

},
"/src/server"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Servidor HTTP sem dependências externas. Uso: node src/server.js
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { abrir } = require('./db');
const { criarRegras, Falha } = require('./regras');
const { qrSVG } = require('./qr');
const { gravarCopia, listarCopias } = require('./copias');

const VERSAO = require('../package.json').version;

function iniciar({ porta = 3000, arquivo, ambiente = 'principal', host = '0.0.0.0', silencioso = false } = {}) {
  const db = abrir(arquivo);
  let versao = Date.now();
  const ouvintes = new Set();
  const avisar = () => {
    versao++;
    for (const res of ouvintes) res.write(`data: ${versao}\n\n`);
  };
  const r = criarRegras(db, avisar);
  const PUB = path.join(__dirname, '..', 'public');
  const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
  const PAGINAS = { '/reservar': 'reservar.html', '/retirada': 'retirada.html', '/': 'index.html', '/entrar': 'entrar.html', '/conta': 'conta.html' };
  const AREAS = ['gestor', 'caixa', 'garcom', 'cozinha'];

  const cookies = (req) => Object.fromEntries(String(req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
  const setCookie = (res, nome, valor, maxAge) => {
    const atual = res.getHeader('Set-Cookie') || [];
    res.setHeader('Set-Cookie', [...atual, `${nome}=${encodeURIComponent(valor)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`]);
  };
  function seguranca(res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'");
  }
  function json(res, status, corpo) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(corpo));
  }
  function arquivoEstatico(res, nome) {
    const alvo = path.normalize(path.join(PUB, nome));
    if (!alvo.startsWith(PUB)) return json(res, 404, { erro: 'Não encontrado.' });
    fs.readFile(alvo, (err, dados) => {
      if (err) return json(res, 404, { erro: 'Não encontrado.' });
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(alvo)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(dados);
    });
  }
  // Folha para imprimir: um cartão por mesa ativa com o QR do link da mesa.
  function paginaQR(req, res) {
    try { exigirEquipe(req, 'gestor'); } catch { return irPara(res, '/entrar?voltar=' + encodeURIComponent('/gestor/qr')); }
    const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
    const porta_ = servidor.address().port;
    const opcoes = process.env.KL_ENDERECO ? [process.env.KL_ENDERECO] : [...ips.map((ip) => `http://${ip}:${porta_}`), `http://localhost:${porta_}`];
    const pedido = new URL(req.url, 'http://x').searchParams.get('base');
    const base = opcoes.includes(pedido) ? pedido : opcoes[0];
    const so = new URL(req.url, 'http://x').searchParams.get('mesa');
    const mesas = db.prepare("SELECT m.*, e.nome AS evento FROM mesas m LEFT JOIN eventos e ON e.id = m.evento_id WHERE m.ativa = 1 ORDER BY m.evento_id IS NOT NULL, CAST(m.identificador AS INTEGER), m.identificador").all().filter((m) => !so || String(m.id) === so);
    const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const nome = (m) => 'Mesa ' + m.identificador;
    const cartoes = mesas.map((m) => `<article class="qr-cartao"><img class="qr-logo" src="/static/kamarote-luna.png" alt="" width="64" height="64"><h2>${esc(nome(m))}</h2>${m.evento ? `<p class="qr-evento">${esc(m.evento)}</p>` : ''}
      <div class="qr-codigo">${qrSVG(base + '/m/' + m.token, { escala: 6 })}</div><p class="qr-chamada">Aponte a câmera para ver o cardápio, pedir e pagar</p><p class="qr-link">${esc(base)}/m/${esc(m.token)}</p></article>`).join('');
    seguranca(res);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QR das mesas · Kamarote Luna</title><link rel="stylesheet" href="/static/estilo.css"></head>
<body class="pagina-qr"><header class="topo nao-imprimir"><a class="marca" href="/gestor"><img class="marca-logo" src="/static/kamarote-luna.png" alt="" width="40" height="40">Kamarote Luna</a></header>
<main class="conteudo"><div class="painel nao-imprimir"><h1>QR das mesas</h1><p class="sub">${mesas.length} mesa(s) ativa(s). Os celulares dos clientes precisam estar na mesma rede do endereço escolhido. Ao gerar um novo link da mesa (Gestão, Mesas), o QR antigo deixa de funcionar e é preciso reimprimir.</p>
<form method="get" class="filtro-dia" action="/gestor/qr"><label>Endereço no QR<select name="base">${opcoes.map((o) => `<option ${o === base ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label><button type="submit">Atualizar</button><button type="button" class="primario" id="imprimir">Imprimir</button></form>
${ambiente !== 'principal' ? '<p class="selo alerta">Ambiente de ensaio: estes QR apontam para o ensaio.</p>' : ''}</div>
<section class="qr-grade">${cartoes || '<p class="vazio">Nenhuma mesa ativa.</p>'}</section></main><script src="/static/qr-imprimir.js"></script></body></html>`);
  }
  function lerCorpo(req) {
    return new Promise((ok, falha) => {
      if (req.method === 'GET') return ok({});
      const tipo = String(req.headers['content-type'] || '');
      const vazio = !req.headers['content-length'] || req.headers['content-length'] === '0';
      if (!tipo.startsWith('application/json')) return vazio && !tipo ? ok({}) : falha(new Falha(415, 'Envie JSON.'));
      let bruto = '';
      req.on('data', (c) => { bruto += c; if (bruto.length > 50000) { falha(new Falha(413, 'Envio grande demais.')); req.destroy(); } });
      req.on('end', () => { try { ok(bruto ? JSON.parse(bruto) : {}); } catch { falha(new Falha(400, 'JSON inválido.')); } });
    });
  }
  const irPara = (res, destino) => { res.writeHead(302, { Location: destino }); res.end(); };
  const tokenDe = (req) => cookies(req).kl_sessao;
  const exigirEquipe = (req, papel) => r.exigirArea(tokenDe(req), papel);
  const contaDe = (req) => r.exigirConta(tokenDe(req));
  // Cliente com conta que faz pedido ou reserva: o registro fica ligado à conta dele.
  const clienteLogado = (req) => { const u = r.usuarioDaSessao(tokenDe(req)); return u?.tipo === 'cliente' ? u.id : null; };
  const dispositivo = (req) => ({ ip: req.socket.remoteAddress || '', ua: String(req.headers['user-agent'] || '').slice(0, 300) });
  function abrirSessao(req, res, s) {
    // Trocar de pessoa no mesmo aparelho encerra a sessão anterior.
    if (tokenDe(req)) r.sair(tokenDe(req));
    setCookie(res, 'kl_sessao', s.token, s.segundos);
    return { usuario: r.contaPublica(s.usuario), destino: s.destino };
  }
  function clienteDe(req, res) {
    const s = r.sessaoCliente(cookies(req).kl_cliente);
    if (s.nova) setCookie(res, 'kl_cliente', s.token, 24 * 3600);
    return s.token;
  }

  // Rotas da API: [método, padrão, manipulador(ctx)]
  const rotas = [];
  const rota = (metodo, padrao, fn) => rotas.push([metodo, new RegExp('^' + padrao.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn]);

  rota('GET', '/api/info', () => ({ ambiente, pagamentos: 'teste', versao: VERSAO, loja: r.lojaPublica() }));

  // Acesso: uma entrada só para a equipe e para os clientes
  rota('POST', '/api/entrar', ({ req, res, corpo }) => {
    const s = r.entrar(corpo, dispositivo(req));
    const curta = s.usuario.areas.includes('gestor') && String(corpo.senha).length < 8;
    return { ...abrirSessao(req, res, s), senhaCurta: curta };
  });
  rota('POST', '/api/cadastro', ({ req, res, corpo }) => abrirSessao(req, res, r.cadastrarCliente(corpo, dispositivo(req))));
  rota('POST', '/api/sair', ({ req, res }) => { r.sair(tokenDe(req)); setCookie(res, 'kl_sessao', '', 0); return { ok: true }; });
  rota('GET', '/api/eu', ({ req }) => { const u = r.usuarioDaSessao(tokenDe(req)); return { usuario: u ? r.contaPublica(u) : null }; });
  rota('GET', '/api/conta', ({ req }) => r.minhaConta(contaDe(req)));
  rota('PATCH', '/api/conta', ({ req, corpo }) => r.editarConta(contaDe(req), corpo));
  rota('POST', '/api/conta/senha', ({ req, corpo }) => r.trocarSenha(contaDe(req), corpo));
  rota('POST', '/api/conta/sessoes/encerrar', ({ req }) => r.encerrarOutras(contaDe(req)));
  rota('POST', '/api/conta/excluir', ({ req, res, corpo }) => { const x = r.excluirConta(contaDe(req), corpo); setCookie(res, 'kl_sessao', '', 0); return x; });

  // Cliente
  rota('GET', '/api/mesa/:token', ({ req, res, p }) => r.visaoCliente(clienteDe(req, res), p.token));
  rota('POST', '/api/mesa/:token/pedidos', ({ req, res, p, corpo }) => r.criarPedido(clienteDe(req, res), p.token, corpo, clienteLogado(req)));
  rota('POST', '/api/mesa/:token/pedidos/:id/pix', ({ req, res, p, corpo }) => r.criarPix(clienteDe(req, res), p.token, p.id, corpo));
  rota('POST', '/api/mesa/:token/pedidos/:id/pix/cancelar', ({ req, res, p }) => r.cancelarPix(clienteDe(req, res), p.token, p.id));
  rota('POST', '/api/mesa/:token/chamados', ({ req, res, p, corpo }) => r.chamarGarcom(clienteDe(req, res), p.token, corpo));
  // Provedor de pagamento SIMULADO. Nenhum dinheiro real circula aqui.
  for (const meio of ['pix', 'cartao']) {
    rota('POST', `/api/provedor-teste/${meio}/:ref/confirmar`, ({ p }) => r.confirmarPixTeste(p.ref));
    rota('POST', `/api/provedor-teste/${meio}/:ref/recusar`, ({ p }) => r.recusarTeste(p.ref));
  }

  // Reservas e retirada (público)
  rota('GET', '/api/reservas/config', () => r.configPublica());
  rota('GET', '/api/reservas/disponibilidade', ({ url }) => r.disponibilidade(url.searchParams.get('dia'), url.searchParams.get('pessoas')));
  rota('POST', '/api/reservas', ({ req, corpo }) => r.criarReserva(corpo, null, clienteLogado(req)));
  rota('GET', '/api/reservas/:codigo', ({ p }) => r.verReserva(p.codigo));
  rota('POST', '/api/reservas/:codigo/cancelar', ({ p }) => r.cancelarReservaCliente(p.codigo));
  rota('GET', '/api/retirada', () => r.infoRetirada());
  rota('POST', '/api/retirada/pedidos', ({ req, res, corpo }) => r.criarRetirada(clienteDe(req, res), corpo, null, clienteLogado(req)));
  rota('GET', '/api/retirada/:codigo', ({ p }) => r.verRetirada(p.codigo));
  rota('POST', '/api/retirada/:codigo/pix', ({ p, corpo }) => r.pixRetirada(p.codigo, corpo));
  rota('POST', '/api/retirada/:codigo/pix/cancelar', ({ p }) => r.cancelarPixRetirada(p.codigo));

  // Recebimentos e balcão: as mesmas regras para garçom e caixa
  for (const a of ['garcom', 'caixa']) {
    rota('POST', `/api/${a}/pedidos/:id/dinheiro`, ({ req, p, corpo }) => r.receberDinheiro(exigirEquipe(req, a), p.id, corpo));
    rota('POST', `/api/${a}/pedidos/:id/cartao`, ({ req, p, corpo }) => r.receberCartao(exigirEquipe(req, a), p.id, corpo));
    rota('POST', `/api/${a}/pedidos/:id/pix`, ({ req, p, corpo }) => r.criarPixGarcom(exigirEquipe(req, a), p.id, corpo));
    rota('POST', `/api/${a}/pedidos/:id/pix/cancelar`, ({ req, p }) => r.cancelarPixGarcom(exigirEquipe(req, a), p.id));
    rota('POST', `/api/${a}/pedidos/:id/cancelar`, ({ req, p }) => r.cancelarPedido(exigirEquipe(req, a), p.id));
    rota('POST', `/api/${a}/caixa/contar`, ({ req, corpo }) => r.contarCaixa(exigirEquipe(req, a), null, corpo.contado));
    rota('POST', `/api/${a}/retirada`, ({ req, corpo }) => r.criarRetiradaEquipe(exigirEquipe(req, a), corpo));
    rota('POST', `/api/${a}/retirada/:id/previsao`, ({ req, p, corpo }) => r.ajustarPrevisao(exigirEquipe(req, a), p.id, corpo));
    rota('POST', `/api/${a}/retirada/:id/entregar`, ({ req, p, corpo }) => r.entregarRetirada(exigirEquipe(req, a), p.id, corpo));
  }
  // Caixa
  rota('GET', '/api/caixa', ({ req }) => r.visaoCaixa(exigirEquipe(req, 'caixa')));
  rota('POST', '/api/caixa/conferir', ({ req, corpo }) => r.conferirCaixa(exigirEquipe(req, 'caixa'), corpo.garcomId, corpo.justificativa));

  // Garçom
  rota('GET', '/api/garcom', ({ req }) => r.visaoGarcom(exigirEquipe(req, 'garcom')));
  rota('POST', '/api/garcom/chamados/:id/assumir', ({ req, p }) => r.assumirChamado(exigirEquipe(req, 'garcom'), p.id));
  rota('POST', '/api/garcom/chamados/:id/concluir', ({ req, p }) => r.concluirChamado(exigirEquipe(req, 'garcom'), p.id));
  rota('POST', '/api/garcom/chamados/:id/transferir', ({ req, p, corpo }) => r.transferirChamado(exigirEquipe(req, 'garcom'), p.id, corpo.para));
  rota('POST', '/api/garcom/tarefas/:id', ({ req, p, corpo }) => r.atualizarTarefa(exigirEquipe(req, 'garcom'), p.id, corpo.status));
  rota('POST', '/api/garcom/mesas/:id/liberar', ({ req, p }) => r.liberarMesa(exigirEquipe(req, 'garcom'), p.id));
  rota('POST', '/api/garcom/mesas/:id/pedidos', ({ req, p, corpo }) => r.criarPedidoGarcom(exigirEquipe(req, 'garcom'), p.id, corpo));

  rota('POST', '/api/garcom/reservas/:id/:status', ({ req, p }) => r.mudarReserva(exigirEquipe(req, 'garcom'), p.id, p.status));


  // Cozinha
  rota('GET', '/api/cozinha', ({ req }) => r.visaoCozinha(exigirEquipe(req, 'cozinha')));
  rota('POST', '/api/cozinha/pedidos/:id', ({ req, p, corpo }) => r.atualizarPedidoCozinha(exigirEquipe(req, 'cozinha'), p.id, corpo.status));
  rota('POST', '/api/cozinha/tarefas/:id', ({ req, p, corpo }) => r.atualizarTarefa(exigirEquipe(req, 'cozinha'), p.id, corpo.status));

  // Gestão
  rota('GET', '/api/gestor', ({ req }) => r.visaoGestor(exigirEquipe(req, 'gestor'), process.env.KL_ENDERECO || 'http://' + (req.headers.host || 'localhost')));
  rota('POST', '/api/gestor/produtos', ({ req, corpo }) => r.criarProduto(exigirEquipe(req, 'gestor'), corpo));
  rota('PATCH', '/api/gestor/produtos/:id', ({ req, p, corpo }) => r.editarProduto(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/turno/abrir', ({ req, corpo }) => r.abrirTurno(exigirEquipe(req, 'gestor'), corpo));
  rota('POST', '/api/gestor/turno/fundo', ({ req, corpo }) => r.definirFundo(exigirEquipe(req, 'gestor'), corpo.garcomId, corpo.fundo));
  rota('POST', '/api/gestor/turno/fechar', ({ req }) => {
    const fechado = r.fecharTurno(exigirEquipe(req, 'gestor'));
    // Cópia de segurança a cada fechamento. Se a pasta estiver sem espaço, o turno continua fechado e a tela avisa.
    let copia = null;
    if (arquivo !== ':memory:') try { copia = gravarCopia(db, arquivo, 'fechamento'); } catch (e) { if (!silencioso) console.error(e); }
    return { ...fechado, copia };
  });
  rota('GET', '/api/gestor/turnos/:id', ({ req, p }) => { exigirEquipe(req, 'gestor'); return r.relatorio(p.id); });
  rota('GET', '/api/gestor/lancamentos/:id', ({ req, p }) => { exigirEquipe(req, 'gestor'); return r.detalheLancamento(p.id); });
  rota('POST', '/api/gestor/mesas', ({ req, corpo }) => r.criarMesa(exigirEquipe(req, 'gestor'), corpo));
  rota('PATCH', '/api/gestor/mesas/:id', ({ req, p, corpo }) => r.editarMesa(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('GET', '/api/gestor/pedidos/:id/estorno', ({ req, p }) => { exigirEquipe(req, 'gestor'); return r.previaEstorno(p.id); });
  rota('POST', '/api/gestor/pedidos/:id/estornar', ({ req, p, corpo }) => r.estornarPedido(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('GET', '/api/gestor/copias', ({ req }) => { exigirEquipe(req, 'gestor'); return { pasta: path.join(path.dirname(arquivo), 'copias'), copias: listarCopias(arquivo) }; });
  rota('POST', '/api/gestor/copias', ({ req }) => {
    const u = exigirEquipe(req, 'gestor');
    if (arquivo === ':memory:') throw new Falha(409, 'Banco em memória não tem cópia.');
    const nome = gravarCopia(db, arquivo, 'manual');
    db.prepare('INSERT INTO auditoria (quando, quem, acao, objeto, detalhe) VALUES (?,?,?,?,?)').run(new Date().toISOString(), `gestor:${u.id}:${u.nome}`, 'copia_gravada', nome, '');
    return { nome };
  });
  rota('POST', '/api/gestor/mesas/:id/novo-link', ({ req, p }) => r.novoLinkMesa(exigirEquipe(req, 'gestor'), p.id));
  rota('POST', '/api/gestor/equipe', ({ req, corpo }) => r.criarPessoa(exigirEquipe(req, 'gestor'), corpo));
  rota('PATCH', '/api/gestor/equipe/:id', ({ req, p, corpo }) => r.editarPessoa(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/equipe/:id/revogar', ({ req, p }) => r.revogarSessoes(exigirEquipe(req, 'gestor'), p.id));
  rota('POST', '/api/gestor/caixa/movimento', ({ req, corpo }) => r.movimentarCaixa(exigirEquipe(req, 'gestor'), corpo));
  rota('POST', '/api/gestor/caixa/contar', ({ req, corpo }) => r.contarCaixa(exigirEquipe(req, 'gestor'), corpo.garcomId, corpo.contado));
  rota('POST', '/api/gestor/caixa/conferir', ({ req, corpo }) => r.conferirCaixa(exigirEquipe(req, 'gestor'), corpo.garcomId, corpo.justificativa));
  rota('POST', '/api/gestor/ajustes/:id', ({ req, p, corpo }) => r.resolverAjuste(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('GET', '/api/gestor/reservas', ({ req, url }) => { exigirEquipe(req, 'gestor'); return r.listarReservas(url.searchParams.get('dia')); });
  rota('POST', '/api/gestor/reservas', ({ req, corpo }) => r.criarReserva(corpo, exigirEquipe(req, 'gestor')));
  rota('PATCH', '/api/gestor/reservas/:id', ({ req, p, corpo }) => r.editarReserva(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/reservas/:id/:status', ({ req, p }) => r.mudarReserva(exigirEquipe(req, 'gestor'), p.id, p.status));
  rota('POST', '/api/gestor/eventos', ({ req, corpo }) => r.criarEvento(exigirEquipe(req, 'gestor'), corpo));
  rota('PATCH', '/api/gestor/eventos/:id', ({ req, p, corpo }) => r.editarEvento(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/eventos/:id/mesas', ({ req, p, corpo }) => r.mesaDeEvento(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('PATCH', '/api/gestor/politicas', ({ req, corpo }) => r.salvarPoliticas(exigirEquipe(req, 'gestor'), corpo));
  rota('POST', '/api/gestor/retirada', ({ req, corpo }) => r.criarRetiradaEquipe(exigirEquipe(req, 'gestor'), corpo));
  rota('POST', '/api/gestor/retirada/:id/previsao', ({ req, p, corpo }) => r.ajustarPrevisao(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/retirada/:id/entregar', ({ req, p, corpo }) => r.entregarRetirada(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('GET', '/api/gestor/estoque', ({ req }) => { exigirEquipe(req, 'gestor'); return { insumos: r.listarInsumos(), fornecedores: r.listarFornecedores(), compras: r.listarCompras() }; });
  rota('POST', '/api/gestor/insumos', ({ req, corpo }) => r.criarInsumo(exigirEquipe(req, 'gestor'), corpo));
  rota('PATCH', '/api/gestor/insumos/:id', ({ req, p, corpo }) => r.editarInsumo(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/insumos/:id/ajuste', ({ req, p, corpo }) => r.ajustarEstoque(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('GET', '/api/gestor/insumos/:id/movimentos', ({ req, p }) => { exigirEquipe(req, 'gestor'); return r.movimentosInsumo(p.id); });
  rota('GET', '/api/gestor/produtos/:id/ficha', ({ req, p }) => { exigirEquipe(req, 'gestor'); return r.fichaDoProduto(p.id); });
  rota('PUT', '/api/gestor/produtos/:id/ficha', ({ req, p, corpo }) => r.salvarFicha(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/fornecedores', ({ req, corpo }) => r.salvarFornecedor(exigirEquipe(req, 'gestor'), null, corpo));
  rota('PATCH', '/api/gestor/fornecedores/:id', ({ req, p, corpo }) => r.salvarFornecedor(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/compras', ({ req, corpo }) => r.registrarCompra(exigirEquipe(req, 'gestor'), corpo));
  rota('POST', '/api/gestor/compras/:id/cancelar', ({ req, p, corpo }) => r.cancelarCompra(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('GET', '/api/gestor/financeiro', ({ req, url }) => { exigirEquipe(req, 'gestor'); return { resumo: r.resumoFinanceiro(), ...r.listarContas({ tipo: url.searchParams.get('tipo'), status: url.searchParams.get('status') }), fornecedores: r.listarFornecedores() }; });
  rota('POST', '/api/gestor/contas', ({ req, corpo }) => r.criarConta(exigirEquipe(req, 'gestor'), corpo));
  rota('POST', '/api/gestor/contas/:id/baixar', ({ req, p, corpo }) => r.baixarConta(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/contas/:id/cancelar', ({ req, p, corpo }) => r.cancelarConta(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/repasses', ({ req, corpo }) => r.registrarRepasse(exigirEquipe(req, 'gestor'), corpo));
  rota('PATCH', '/api/gestor/taxas', ({ req, corpo }) => r.salvarTaxas(exigirEquipe(req, 'gestor'), corpo));
  rota('GET', '/api/gestor/pedidos', ({ req, url }) => { exigirEquipe(req, 'gestor'); return r.listarPedidos(Object.fromEntries(url.searchParams)); });
  rota('GET', '/api/gestor/relatorio', ({ req, url }) => { exigirEquipe(req, 'gestor'); return r.relatorioPeriodo(Object.fromEntries(url.searchParams)); });
  rota('GET', '/api/gestor/relatorio.csv', ({ req, res, url }) => {
    const { arquivo: nome, csv } = r.relatorioCSV(exigirEquipe(req, 'gestor'), Object.fromEntries(url.searchParams));
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${nome}"`, 'Cache-Control': 'no-store' });
    res.end(csv);
  });
  rota('GET', '/api/gestor/clientes', ({ req }) => { exigirEquipe(req, 'gestor'); return r.listarClientes(); });
  rota('POST', '/api/gestor/clientes/:id/senha', ({ req, p }) => r.senhaProvisoria(exigirEquipe(req, 'gestor'), p.id));
  rota('GET', '/api/gestor/pedidos/:id/conciliacao', ({ req, p }) => { exigirEquipe(req, 'gestor'); return r.conciliacaoPedido(p.id); });
  rota('GET', '/api/gestor/auditoria', ({ req }) => { exigirEquipe(req, 'gestor'); return r.auditoriaRecente(); });

  const servidor = http.createServer(async (req, res) => {
    seguranca(res);
    const url = new URL(req.url, 'http://x');
    const caminho = url.pathname;
    try {
      if (caminho === '/api/eventos') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
        res.write(`retry: 2000\ndata: ${versao}\n\n`);
        ouvintes.add(res);
        const pulso = setInterval(() => res.write(': ok\n\n'), 25000);
        req.on('close', () => { clearInterval(pulso); ouvintes.delete(res); });
        return;
      }
      if (caminho.startsWith('/api/')) {
        // Outro site aberto no mesmo navegador não pode agir com a sessão de quem está conectado.
        const origem = req.headers.origin;
        if (req.method !== 'GET' && origem && (origem === 'null' || new URL(origem).host !== req.headers.host)) throw new Falha(403, 'Pedido recusado: veio de outro endereço.');
        for (const [metodo, re, fn] of rotas) {
          const m = caminho.match(re);
          if (m && metodo === req.method) {
            const corpo = await lerCorpo(req);
            const p = Object.fromEntries(Object.entries(m.groups || {}).map(([k, v]) => [k, decodeURIComponent(v)]));
            const resposta = await fn({ req, res, p, corpo, url });
            return res.writableEnded ? undefined : json(res, 200, resposta);
          }
        }
        return json(res, 404, { erro: 'Rota não encontrada.' });
      }
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      if (caminho === '/favicon.ico') { res.writeHead(204); return res.end(); }
      if (caminho === '/gestor/qr') return paginaQR(req, res);
      if (caminho === '/equipe') return irPara(res, '/entrar');
      const area = caminho.slice(1);
      if (AREAS.includes(area)) {
        const u = r.usuarioDaSessao(tokenDe(req));
        if (!u) return irPara(res, '/entrar?voltar=' + encodeURIComponent(caminho));
        if (u.trocar_senha || !u.areas.includes(area)) return irPara(res, r.destinoDe(u));
        return arquivoEstatico(res, 'painel.html');
      }
      if (PAGINAS[caminho]) return arquivoEstatico(res, PAGINAS[caminho]);
      if (/^\/m\/[\w-]+$/.test(caminho)) return arquivoEstatico(res, 'cliente.html');
      if (/^\/reserva\/[\w-]+$/.test(caminho)) return arquivoEstatico(res, 'reservar.html');
      if (/^\/retirada\/[\w-]+$/.test(caminho)) return arquivoEstatico(res, 'retirada.html');
      if (/^\/static\/[\w.-]+$/.test(caminho)) return arquivoEstatico(res, caminho.slice(8));
      return json(res, 404, { erro: 'Página não encontrada.' });
    } catch (e) {
      if (e instanceof Falha) return json(res, e.status, { erro: e.message });
      if (!silencioso) console.error(e);
      return json(res, 500, { erro: 'Erro inesperado no servidor. Tente de novo.' });
    }
  });

  return new Promise((ok) => {
    servidor.listen(porta, host, () => {
      const porta_ = servidor.address().port;
      if (!silencioso) {
        const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
        const m8 = db.prepare("SELECT token FROM mesas WHERE identificador = '08'").get()?.token;
        console.log(`\nKamarote Luna · ambiente ${ambiente.toUpperCase()} · pagamentos de TESTE (nada é cobrado)`);
        console.log(`Banco: ${arquivo}`);
        console.log(`\nNeste computador:  http://localhost:${porta_}`);
        for (const ip of ips) console.log(`Na rede local:     http://${ip}:${porta_}`);
        if (m8) console.log(`Mesa 08 (cliente): http://localhost:${porta_}/m/${m8}`);
        console.log('\nPara parar: Ctrl+C\n');
      }
      ok({
        porta: porta_, db, regras: r,
        fechar: () => new Promise((f) => { for (const o of ouvintes) o.end(); servidor.close(() => { db.close(); f(); }); servidor.closeAllConnections?.(); }),
      });
    });
  });
}

if (require.main === module) {
  const ambiente = process.argv.includes('--ensaio') ? 'ensaio' : (process.env.KL_AMBIENTE || 'principal');
  const padrao = path.join(__dirname, '..', 'dados', ambiente === 'ensaio' ? 'ensaio.db' : 'kamarote.db');
  iniciar({ porta: Number(process.env.PORT || (ambiente === 'ensaio' ? 3100 : 3000)), arquivo: process.env.KL_DB || padrao, ambiente });
}

module.exports = { iniciar };

},
"/src/db"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Banco compartilhado (SQLite embutido no Node 22+). Valores em centavos.
const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS equipe (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  papel TEXT NOT NULL CHECK (papel IN ('gestor','garcom','cozinha')),
  pin_hash TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS sessoes (
  token TEXT PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('equipe','cliente')),
  equipe_id INTEGER REFERENCES equipe(id),
  criada_em TEXT NOT NULL,
  expira_em TEXT NOT NULL,
  revogada INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS mesas (
  id INTEGER PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  lugares INTEGER NOT NULL DEFAULT 4
);

CREATE TABLE IF NOT EXISTS ocupacoes (
  id INTEGER PRIMARY KEY,
  mesa_id INTEGER NOT NULL REFERENCES mesas(id),
  aberta_em TEXT NOT NULL,
  encerrada_em TEXT,
  encerrada_por INTEGER REFERENCES equipe(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ocupacao_aberta_unica ON ocupacoes(mesa_id) WHERE encerrada_em IS NULL;

CREATE TABLE IF NOT EXISTS produtos (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  categoria TEXT NOT NULL,
  descricao TEXT NOT NULL DEFAULT '',
  preco INTEGER NOT NULL CHECK (preco > 0),
  destino TEXT NOT NULL CHECK (destino IN ('cozinha','salao')),
  disponivel INTEGER NOT NULL DEFAULT 1,
  estoque INTEGER CHECK (estoque IS NULL OR estoque >= 0),
  atualizado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS turnos (
  id INTEGER PRIMARY KEY,
  aberto_em TEXT NOT NULL,
  aberto_por INTEGER NOT NULL REFERENCES equipe(id),
  fechado_em TEXT,
  fechado_por INTEGER REFERENCES equipe(id),
  resumo TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS turno_aberto_unico ON turnos((1)) WHERE fechado_em IS NULL;

CREATE TABLE IF NOT EXISTS caixas (
  id INTEGER PRIMARY KEY,
  turno_id INTEGER NOT NULL REFERENCES turnos(id),
  garcom_id INTEGER NOT NULL REFERENCES equipe(id),
  fundo INTEGER NOT NULL DEFAULT 0 CHECK (fundo >= 0),
  UNIQUE (turno_id, garcom_id)
);

CREATE TABLE IF NOT EXISTS pedidos (
  id INTEGER PRIMARY KEY,
  ocupacao_id INTEGER NOT NULL REFERENCES ocupacoes(id),
  mesa_id INTEGER NOT NULL REFERENCES mesas(id),
  turno_id INTEGER NOT NULL REFERENCES turnos(id),
  sessao_cliente TEXT NOT NULL,
  idem TEXT NOT NULL,
  total INTEGER NOT NULL CHECK (total > 0),
  status TEXT NOT NULL CHECK (status IN ('aguardando_pagamento','pago','cancelado')),
  observacao TEXT NOT NULL DEFAULT '',
  criado_em TEXT NOT NULL,
  quitado_em TEXT,
  cancelado_por INTEGER REFERENCES equipe(id),
  UNIQUE (sessao_cliente, idem)
);

CREATE TABLE IF NOT EXISTS itens (
  id INTEGER PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  produto_id INTEGER NOT NULL REFERENCES produtos(id),
  nome TEXT NOT NULL,
  preco INTEGER NOT NULL,
  qtd INTEGER NOT NULL CHECK (qtd > 0),
  destino TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tentativas (
  id INTEGER PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  meio TEXT NOT NULL CHECK (meio IN ('pix')),
  valor INTEGER NOT NULL CHECK (valor > 0),
  referencia TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('pendente','confirmada','expirada')),
  idem TEXT NOT NULL,
  criada_em TEXT NOT NULL,
  confirmada_em TEXT,
  UNIQUE (pedido_id, idem)
);

CREATE TABLE IF NOT EXISTS recebimentos (
  id INTEGER PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  turno_id INTEGER NOT NULL REFERENCES turnos(id),
  meio TEXT NOT NULL CHECK (meio IN ('pix','dinheiro')),
  valor INTEGER NOT NULL CHECK (valor > 0),
  entregue INTEGER,
  troco INTEGER,
  garcom_id INTEGER REFERENCES equipe(id),
  tentativa_id INTEGER UNIQUE REFERENCES tentativas(id),
  referencia TEXT NOT NULL UNIQUE,
  idem TEXT UNIQUE,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tarefas (
  id INTEGER PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  item_id INTEGER NOT NULL UNIQUE REFERENCES itens(id),
  destino TEXT NOT NULL CHECK (destino IN ('cozinha','salao')),
  status TEXT NOT NULL CHECK (status IN ('na_fila','em_preparo','pronto','entregue')),
  liberada_em TEXT NOT NULL,
  atualizada_em TEXT NOT NULL,
  atualizada_por INTEGER REFERENCES equipe(id)
);

CREATE TABLE IF NOT EXISTS chamados (
  id INTEGER PRIMARY KEY,
  mesa_id INTEGER NOT NULL REFERENCES mesas(id),
  ocupacao_id INTEGER NOT NULL REFERENCES ocupacoes(id),
  pedido_id INTEGER REFERENCES pedidos(id),
  sessao_cliente TEXT,
  tipo TEXT NOT NULL CHECK (tipo IN ('pagamento','ajuda')),
  nota INTEGER,
  status TEXT NOT NULL CHECK (status IN ('aberto','assumido','concluido')),
  assumido_por INTEGER REFERENCES equipe(id),
  criado_em TEXT NOT NULL,
  assumido_em TEXT,
  concluido_em TEXT
);

CREATE TABLE IF NOT EXISTS auditoria (
  id INTEGER PRIMARY KEY,
  quando TEXT NOT NULL,
  quem TEXT NOT NULL,
  acao TEXT NOT NULL,
  objeto TEXT NOT NULL,
  detalhe TEXT NOT NULL DEFAULT ''
);
`;

function hashPin(pin, salt = crypto.randomBytes(16).toString('hex')) {
  const h = crypto.scryptSync(String(pin), salt, 32).toString('hex');
  return salt + ':' + h;
}
function confereHash(pin, guardado) {
  const [salt, h] = String(guardado).split(':');
  const calc = crypto.scryptSync(String(pin), salt, 32);
  const esperado = Buffer.from(h, 'hex');
  return esperado.length === calc.length && crypto.timingSafeEqual(esperado, calc);
}

// "João da Silva" vira "joao.da.silva"; recebe um número se já existir.
const normalizarLogin = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, '.').replace(/[^a-z0-9._-]/g, '');
function loginLivre(nome, existe) {
  const base = normalizarLogin(nome).slice(0, 30) || 'pessoa';
  let l = base;
  for (let n = 2; existe(l); n++) l = base + n;
  return l;
}

// Dados fictícios de partida. PINs de teste documentados em COMO_USAR.md.
const EQUIPE_INICIAL = [
  ['Marta', 'gestor', '1234'],
  ['Ana', 'garcom', '2222'],
  ['Bruno', 'garcom', '3333'],
  ['Carlos', 'cozinha', '4444'],
  ['Lia', 'caixa', '6666'],
];
const PRODUTOS_INICIAIS = [
  ['Costela na brasa', 'Pratos', 'Com mandioca cozida e vinagrete.', 6800, 'cozinha', 20],
  ['Risoto de cogumelos', 'Pratos', 'Arroz arbóreo, shiitake e parmesão.', 5400, 'cozinha', 15],
  ['Burger da casa', 'Pratos', 'Pão brioche, blend 160 g e cheddar.', 3900, 'cozinha', null],
  ['Batata rústica', 'Porções', 'Com alecrim e maionese da casa.', 2400, 'cozinha', null],
  ['Brownie com sorvete', 'Sobremesas', 'Brownie morno e sorvete de creme.', 1800, 'cozinha', 12],
  ['Suco de laranja', 'Bebidas', 'Garrafa 300 ml, da geladeira.', 1200, 'salao', 30],
  ['Refrigerante lata', 'Bebidas', 'Lata 350 ml.', 800, 'salao', 40],
  ['Água sem gás', 'Bebidas', 'Garrafa 500 ml.', 500, 'salao', null],
  ['Cerveja long neck', 'Bebidas', 'Garrafa 355 ml.', 1100, 'salao', 24],
];

// Migrações: cada passo leva o banco da versão N-1 para N sem perder dados.
// Antes de migrar um banco que já tem dados, uma cópia é gravada em dados/copias/.
// Estoque simples dos produtos vira insumo com ficha 1:1, preservando o saldo.
const CONVERTER_ESTOQUE = `
  INSERT OR IGNORE INTO insumos (nome, unidade, estoque, criado_em) SELECT nome, 'un', estoque, COALESCE(atualizado_em, datetime('now')) FROM produtos WHERE estoque IS NOT NULL;
  INSERT OR IGNORE INTO ficha_tecnica (produto_id, insumo_id, quantidade) SELECT p.id, i.id, 1 FROM produtos p JOIN insumos i ON i.nome = p.nome WHERE p.estoque IS NOT NULL;
  INSERT INTO estoque_movimentos (insumo_id, tipo, quantidade, saldo_apos, motivo, quando, por) SELECT id, 'inicial', estoque, estoque, 'Saldo do estoque simples na migração', criado_em, 'sistema' FROM insumos WHERE id NOT IN (SELECT insumo_id FROM estoque_movimentos);
  UPDATE produtos SET estoque = NULL WHERE id IN (SELECT produto_id FROM ficha_tecnica);
`;

const MIGRACOES = [
  null, // versão 1 = SCHEMA acima
  // 2 · Etapa 1 do sistema completo: mesas e equipe dinâmicas, pedido do garçom,
  // cartão de teste, ajustes de Pix tardio, estornos e contagem do caixa.
  `
  ALTER TABLE mesas ADD COLUMN identificador TEXT;
  ALTER TABLE mesas ADD COLUMN ativa INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE mesas ADD COLUMN pode_unir INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE mesas ADD COLUMN evento_id INTEGER;
  ALTER TABLE mesas ADD COLUMN criada_em TEXT;
  UPDATE mesas SET identificador = printf('%02d', id) WHERE identificador IS NULL;
  CREATE UNIQUE INDEX mesa_identificador_unico ON mesas(identificador);
  ALTER TABLE equipe ADD COLUMN criado_em TEXT;
  ALTER TABLE pedidos ADD COLUMN origem TEXT NOT NULL DEFAULT 'cliente';
  ALTER TABLE pedidos ADD COLUMN garcom_id INTEGER REFERENCES equipe(id);
  CREATE TABLE recebimentos_v2 (
    id INTEGER PRIMARY KEY,
    pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
    turno_id INTEGER NOT NULL REFERENCES turnos(id),
    meio TEXT NOT NULL CHECK (meio IN ('pix','dinheiro','cartao')),
    valor INTEGER NOT NULL CHECK (valor > 0),
    entregue INTEGER,
    troco INTEGER,
    garcom_id INTEGER REFERENCES equipe(id),
    tentativa_id INTEGER UNIQUE REFERENCES tentativas(id),
    referencia TEXT NOT NULL UNIQUE,
    idem TEXT UNIQUE,
    criado_em TEXT NOT NULL,
    em_ajuste INTEGER NOT NULL DEFAULT 0
  );
  INSERT INTO recebimentos_v2 (id, pedido_id, turno_id, meio, valor, entregue, troco, garcom_id, tentativa_id, referencia, idem, criado_em)
    SELECT id, pedido_id, turno_id, meio, valor, entregue, troco, garcom_id, tentativa_id, referencia, idem, criado_em FROM recebimentos;
  DROP TABLE recebimentos;
  ALTER TABLE recebimentos_v2 RENAME TO recebimentos;
  CREATE TABLE ajustes (
    id INTEGER PRIMARY KEY,
    pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
    recebimento_id INTEGER REFERENCES recebimentos(id),
    turno_id INTEGER REFERENCES turnos(id),
    motivo TEXT NOT NULL CHECK (motivo IN ('pix_tardio_cancelado','pix_tardio_turno_fechado','excedente')),
    valor INTEGER NOT NULL CHECK (valor > 0),
    status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','resolvido')),
    tratamento TEXT CHECK (tratamento IN ('estornar','manter')),
    justificativa TEXT,
    criado_em TEXT NOT NULL,
    resolvido_por INTEGER REFERENCES equipe(id),
    resolvido_em TEXT
  );
  CREATE TABLE estornos (
    id INTEGER PRIMARY KEY,
    recebimento_id INTEGER NOT NULL REFERENCES recebimentos(id),
    ajuste_id INTEGER REFERENCES ajustes(id),
    turno_id INTEGER REFERENCES turnos(id),
    valor INTEGER NOT NULL CHECK (valor > 0),
    referencia TEXT NOT NULL UNIQUE,
    motivo TEXT NOT NULL,
    por INTEGER NOT NULL REFERENCES equipe(id),
    criado_em TEXT NOT NULL
  );
  CREATE TABLE caixa_movimentos (
    id INTEGER PRIMARY KEY,
    caixa_id INTEGER NOT NULL REFERENCES caixas(id),
    tipo TEXT NOT NULL CHECK (tipo IN ('suprimento','sangria')),
    valor INTEGER NOT NULL CHECK (valor > 0),
    motivo TEXT NOT NULL,
    por INTEGER NOT NULL REFERENCES equipe(id),
    criado_em TEXT NOT NULL
  );
  ALTER TABLE caixas ADD COLUMN contado INTEGER;
  ALTER TABLE caixas ADD COLUMN contado_em TEXT;
  ALTER TABLE caixas ADD COLUMN contado_por INTEGER REFERENCES equipe(id);
  ALTER TABLE caixas ADD COLUMN justificativa TEXT;
  ALTER TABLE caixas ADD COLUMN conferido_por INTEGER REFERENCES equipe(id);
  ALTER TABLE caixas ADD COLUMN conferido_em TEXT;
  `,
  // 3 · Etapa 2: reservas, eventos com mesas temporárias, retirada com previsão e políticas configuráveis.
  `
  ALTER TABLE produtos ADD COLUMN tempo_preparo INTEGER NOT NULL DEFAULT 0;
  UPDATE produtos SET tempo_preparo = CASE WHEN destino = 'cozinha' THEN 15 ELSE 0 END;
  CREATE TABLE eventos (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL,
    inicio TEXT NOT NULL,
    fim TEXT NOT NULL,
    ativo INTEGER NOT NULL DEFAULT 1,
    criado_em TEXT NOT NULL,
    criado_por INTEGER REFERENCES equipe(id)
  );
  CREATE TABLE reservas (
    id INTEGER PRIMARY KEY,
    codigo TEXT NOT NULL UNIQUE,
    nome TEXT NOT NULL,
    telefone TEXT NOT NULL DEFAULT '',
    pessoas INTEGER NOT NULL CHECK (pessoas > 0),
    inicio TEXT NOT NULL,
    fim TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('confirmada','chegou','nao_compareceu','cancelada','concluida')),
    observacao TEXT NOT NULL DEFAULT '',
    origem TEXT NOT NULL DEFAULT 'cliente',
    mesas_adicionais INTEGER NOT NULL DEFAULT 0,
    valor_adicional INTEGER NOT NULL DEFAULT 0,
    idem TEXT UNIQUE,
    criado_em TEXT NOT NULL,
    criado_por INTEGER REFERENCES equipe(id),
    atualizado_em TEXT,
    atualizado_por INTEGER REFERENCES equipe(id)
  );
  CREATE TABLE reserva_mesas (
    reserva_id INTEGER NOT NULL REFERENCES reservas(id),
    mesa_id INTEGER NOT NULL REFERENCES mesas(id),
    PRIMARY KEY (reserva_id, mesa_id)
  );
  CREATE TABLE pedidos_v3 (
    id INTEGER PRIMARY KEY,
    canal TEXT NOT NULL DEFAULT 'mesa' CHECK (canal IN ('mesa','retirada')),
    ocupacao_id INTEGER REFERENCES ocupacoes(id),
    mesa_id INTEGER REFERENCES mesas(id),
    turno_id INTEGER NOT NULL REFERENCES turnos(id),
    sessao_cliente TEXT NOT NULL,
    idem TEXT NOT NULL,
    total INTEGER NOT NULL CHECK (total > 0),
    status TEXT NOT NULL CHECK (status IN ('aguardando_pagamento','pago','cancelado')),
    observacao TEXT NOT NULL DEFAULT '',
    criado_em TEXT NOT NULL,
    quitado_em TEXT,
    cancelado_por INTEGER REFERENCES equipe(id),
    origem TEXT NOT NULL DEFAULT 'cliente',
    garcom_id INTEGER REFERENCES equipe(id),
    codigo TEXT UNIQUE,
    nome_cliente TEXT,
    telefone TEXT,
    previsao_em TEXT,
    retirado_em TEXT,
    retirado_por INTEGER REFERENCES equipe(id),
    UNIQUE (sessao_cliente, idem),
    CHECK (canal = 'retirada' OR (mesa_id IS NOT NULL AND ocupacao_id IS NOT NULL))
  );
  INSERT INTO pedidos_v3 (id, canal, ocupacao_id, mesa_id, turno_id, sessao_cliente, idem, total, status, observacao, criado_em, quitado_em, cancelado_por, origem, garcom_id)
    SELECT id, 'mesa', ocupacao_id, mesa_id, turno_id, sessao_cliente, idem, total, status, observacao, criado_em, quitado_em, cancelado_por, origem, garcom_id FROM pedidos;
  DROP TABLE pedidos;
  ALTER TABLE pedidos_v3 RENAME TO pedidos;
  CREATE TABLE retirada_historico (
    id INTEGER PRIMARY KEY,
    pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
    etapa TEXT NOT NULL,
    previsao_em TEXT,
    nota TEXT NOT NULL DEFAULT '',
    quando TEXT NOT NULL,
    por TEXT NOT NULL
  );
  INSERT OR IGNORE INTO config (chave, valor) VALUES
    ('reserva_duracao_min', '120'), ('reserva_abertura', '18:00'), ('reserva_ultimo_horario', '22:30'),
    ('reserva_tolerancia_min', '15'), ('reserva_max_mesas_unidas', '4'), ('reserva_valor_mesa_adicional', '0'),
    ('reserva_sinal', '0'), ('retirada_ativa', '1'), ('retirada_minutos_base', '5'), ('retirada_minutos_por_item_na_fila', '2');
  `,
  // 4 · Etapa 3: insumos, ficha técnica, movimentos de estoque, fornecedores, compras, contas a pagar e receber, repasses.
  `
  CREATE TABLE insumos (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
    unidade TEXT NOT NULL CHECK (unidade IN ('un','g','ml')),
    estoque INTEGER NOT NULL DEFAULT 0,
    estoque_minimo INTEGER NOT NULL DEFAULT 0,
    custo_medio REAL NOT NULL DEFAULT 0,
    ativo INTEGER NOT NULL DEFAULT 1,
    criado_em TEXT NOT NULL
  );
  CREATE TABLE ficha_tecnica (
    produto_id INTEGER NOT NULL REFERENCES produtos(id),
    insumo_id INTEGER NOT NULL REFERENCES insumos(id),
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    PRIMARY KEY (produto_id, insumo_id)
  );
  CREATE TABLE fornecedores (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
    documento TEXT NOT NULL DEFAULT '',
    contato TEXT NOT NULL DEFAULT '',
    ativo INTEGER NOT NULL DEFAULT 1,
    criado_em TEXT NOT NULL
  );
  CREATE TABLE compras (
    id INTEGER PRIMARY KEY,
    fornecedor_id INTEGER NOT NULL REFERENCES fornecedores(id),
    nota TEXT NOT NULL DEFAULT '',
    data TEXT NOT NULL,
    total INTEGER NOT NULL CHECK (total > 0),
    status TEXT NOT NULL DEFAULT 'registrada' CHECK (status IN ('registrada','cancelada')),
    idem TEXT UNIQUE,
    criado_em TEXT NOT NULL,
    criado_por INTEGER REFERENCES equipe(id)
  );
  CREATE TABLE compra_itens (
    id INTEGER PRIMARY KEY,
    compra_id INTEGER NOT NULL REFERENCES compras(id),
    insumo_id INTEGER NOT NULL REFERENCES insumos(id),
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    custo_total INTEGER NOT NULL CHECK (custo_total >= 0)
  );
  CREATE TABLE estoque_movimentos (
    id INTEGER PRIMARY KEY,
    insumo_id INTEGER NOT NULL REFERENCES insumos(id),
    tipo TEXT NOT NULL CHECK (tipo IN ('compra','venda','cancelamento','ajuste','inicial')),
    quantidade INTEGER NOT NULL,
    saldo_apos INTEGER NOT NULL,
    custo_unit REAL NOT NULL DEFAULT 0,
    compra_id INTEGER REFERENCES compras(id),
    pedido_id INTEGER REFERENCES pedidos(id),
    item_id INTEGER REFERENCES itens(id),
    motivo TEXT NOT NULL DEFAULT '',
    quando TEXT NOT NULL,
    por TEXT NOT NULL
  );
  CREATE INDEX estoque_mov_insumo ON estoque_movimentos(insumo_id, id);
  CREATE INDEX estoque_mov_pedido ON estoque_movimentos(pedido_id);
  CREATE TABLE repasses (
    id INTEGER PRIMARY KEY,
    meio TEXT NOT NULL,
    data TEXT NOT NULL,
    bruto INTEGER NOT NULL,
    taxas INTEGER NOT NULL,
    liquido_previsto INTEGER NOT NULL,
    recebido INTEGER NOT NULL,
    diferenca INTEGER NOT NULL,
    referencia TEXT NOT NULL DEFAULT '',
    criado_em TEXT NOT NULL,
    criado_por INTEGER REFERENCES equipe(id)
  );
  CREATE TABLE contas (
    id INTEGER PRIMARY KEY,
    tipo TEXT NOT NULL CHECK (tipo IN ('pagar','receber')),
    categoria TEXT NOT NULL DEFAULT '',
    descricao TEXT NOT NULL,
    valor INTEGER NOT NULL CHECK (valor > 0),
    taxa INTEGER NOT NULL DEFAULT 0,
    liquido INTEGER NOT NULL,
    vencimento TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','baixada','cancelada')),
    fornecedor_id INTEGER REFERENCES fornecedores(id),
    compra_id INTEGER REFERENCES compras(id),
    recebimento_id INTEGER UNIQUE REFERENCES recebimentos(id),
    repasse_id INTEGER REFERENCES repasses(id),
    meio TEXT,
    baixa_valor INTEGER,
    baixa_meio TEXT,
    baixa_referencia TEXT,
    baixado_em TEXT,
    baixado_por INTEGER REFERENCES equipe(id),
    criado_em TEXT NOT NULL,
    criado_por TEXT NOT NULL
  );
  CREATE INDEX contas_tipo_status ON contas(tipo, status, vencimento);
  ${CONVERTER_ESTOQUE}
  INSERT OR IGNORE INTO config (chave, valor) VALUES
    ('taxa_pix_bp', '99'), ('prazo_pix_dias', '0'), ('taxa_cartao_bp', '299'), ('prazo_cartao_dias', '30');
  `,
  // 5 · Login único: usuário por pessoa, vários perfis, caixa, contas de cliente, sessões por aparelho.
  // Também: observação por item, ambiente da mesa e cobrança de cartão de teste no celular.
  (db) => {
    db.exec(`
    CREATE TABLE equipe_v5 (
      id INTEGER PRIMARY KEY,
      nome TEXT NOT NULL,
      login TEXT NOT NULL DEFAULT '',
      papel TEXT NOT NULL CHECK (papel IN ('gestor','garcom','cozinha','caixa')),
      pin_hash TEXT NOT NULL,
      trocar_senha INTEGER NOT NULL DEFAULT 0,
      ativo INTEGER NOT NULL DEFAULT 1,
      criado_em TEXT
    );
    INSERT INTO equipe_v5 (id, nome, papel, pin_hash, ativo, criado_em) SELECT id, nome, papel, pin_hash, ativo, criado_em FROM equipe;
    DROP TABLE equipe;
    ALTER TABLE equipe_v5 RENAME TO equipe;
    CREATE TABLE equipe_perfis (
      equipe_id INTEGER NOT NULL REFERENCES equipe(id),
      papel TEXT NOT NULL CHECK (papel IN ('gestor','garcom','cozinha','caixa')),
      PRIMARY KEY (equipe_id, papel)
    );
    INSERT INTO equipe_perfis (equipe_id, papel) SELECT id, papel FROM equipe;
    CREATE TABLE clientes (
      id INTEGER PRIMARY KEY,
      nome TEXT NOT NULL,
      telefone TEXT UNIQUE,
      email TEXT UNIQUE,
      senha_hash TEXT NOT NULL,
      trocar_senha INTEGER NOT NULL DEFAULT 0,
      ativo INTEGER NOT NULL DEFAULT 1,
      criado_em TEXT NOT NULL
    );
    ALTER TABLE sessoes ADD COLUMN cliente_id INTEGER REFERENCES clientes(id);
    ALTER TABLE sessoes ADD COLUMN aparelho TEXT NOT NULL DEFAULT '';
    ALTER TABLE sessoes ADD COLUMN ultimo_uso TEXT;
    UPDATE sessoes SET revogada = 1 WHERE tipo = 'equipe';
    CREATE TABLE acesso_falhas (id INTEGER PRIMARY KEY, login TEXT NOT NULL, ip TEXT NOT NULL, quando TEXT NOT NULL);
    CREATE INDEX acesso_falhas_ip ON acesso_falhas(ip, quando);
    ALTER TABLE pedidos ADD COLUMN cliente_id INTEGER REFERENCES clientes(id);
    ALTER TABLE reservas ADD COLUMN cliente_id INTEGER REFERENCES clientes(id);
    ALTER TABLE itens ADD COLUMN observacao TEXT NOT NULL DEFAULT '';
    ALTER TABLE mesas ADD COLUMN ambiente TEXT NOT NULL DEFAULT 'Salão';
    CREATE TABLE tentativas_v5 (
      id INTEGER PRIMARY KEY,
      pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
      meio TEXT NOT NULL CHECK (meio IN ('pix','cartao')),
      valor INTEGER NOT NULL CHECK (valor > 0),
      referencia TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL CHECK (status IN ('pendente','confirmada','expirada','recusada')),
      idem TEXT NOT NULL,
      criada_em TEXT NOT NULL,
      confirmada_em TEXT,
      UNIQUE (pedido_id, idem)
    );
    INSERT INTO tentativas_v5 SELECT id, pedido_id, meio, valor, referencia, status, idem, criada_em, confirmada_em FROM tentativas;
    DROP TABLE tentativas;
    ALTER TABLE tentativas_v5 RENAME TO tentativas;
    INSERT OR IGNORE INTO config (chave, valor) VALUES ('caixa_pode_conferir', '0');
    `);
    const usados = new Set();
    for (const e of db.prepare('SELECT id, nome FROM equipe ORDER BY id').all()) {
      const login = loginLivre(e.nome, (l) => usados.has(l));
      usados.add(login);
      db.prepare('UPDATE equipe SET login = ? WHERE id = ?').run(login, e.id);
    }
    db.exec('CREATE UNIQUE INDEX equipe_login_unico ON equipe(login)');
  },
];
const VERSAO_ATUAL = MIGRACOES.length;

function migrar(db, arquivo, ate = VERSAO_ATUAL) {
  const linha = db.prepare("SELECT valor FROM config WHERE chave = 'versao_esquema'").get();
  let versao = linha ? Number(linha.valor) : 1;
  if (versao >= VERSAO_ATUAL) return;
  const temDados = db.prepare('SELECT COUNT(*) AS n FROM turnos').get().n + db.prepare('SELECT COUNT(*) AS n FROM pedidos').get().n > 0;
  if (arquivo !== ':memory:' && linha && (temDados || versao < VERSAO_ATUAL)) {
    const pasta = path.join(path.dirname(arquivo), 'copias');
    fs.mkdirSync(pasta, { recursive: true });
    const destino = path.join(pasta, `${path.basename(arquivo, '.db')}-v${versao}-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
    db.exec(`VACUUM INTO '${destino.replace(/'/g, "''")}'`);
  }
  db.exec('PRAGMA foreign_keys = OFF');
  while (versao < ate) {
    versao++;
    db.exec('BEGIN');
    try {
      const passo = MIGRACOES[versao - 1];
      if (typeof passo === 'function') passo(db); else db.exec(passo);
      const solto = db.prepare('PRAGMA foreign_key_check').get();
      if (solto) throw new Error(`vínculo perdido em ${solto.table}`);
      db.prepare("INSERT INTO config (chave, valor) VALUES ('versao_esquema', ?) ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor").run(String(versao));
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw new Error(`Falha ao migrar o banco para a versão ${versao}: ${e.message}`);
    }
  }
  db.exec('PRAGMA foreign_keys = ON');
}

function abrir(arquivo) {
  if (arquivo !== ':memory:') fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  const db = new DatabaseSync(arquivo);
  db.exec(SCHEMA);
  migrar(db, arquivo);
  const agora = new Date().toISOString();
  const temEquipe = db.prepare('SELECT COUNT(*) AS n FROM equipe').get().n;
  if (!temEquipe) {
    const insE = db.prepare('INSERT INTO equipe (nome, login, papel, pin_hash, criado_em) VALUES (?,?,?,?,?)');
    for (const [nome, papel, pin] of EQUIPE_INICIAL) {
      const r = insE.run(nome, normalizarLogin(nome), papel, hashPin(pin), agora);
      db.prepare('INSERT INTO equipe_perfis (equipe_id, papel) VALUES (?,?)').run(r.lastInsertRowid, papel);
    }
    const insM = db.prepare('INSERT INTO mesas (id, token, lugares, identificador, criada_em) VALUES (?,?,?,?,?)');
    for (let i = 1; i <= 8; i++) insM.run(i, crypto.randomBytes(9).toString('base64url'), i % 3 === 0 ? 6 : 4, String(i).padStart(2, '0'), agora);
    const insP = db.prepare('INSERT INTO produtos (nome, categoria, descricao, preco, destino, estoque, atualizado_em) VALUES (?,?,?,?,?,?,?)');
    for (const p of PRODUTOS_INICIAIS) insP.run(...p, agora);
    // Tempos de preparo fictícios até a equipe informar os reais.
    const tempos = { 'Costela na brasa': 25, 'Risoto de cogumelos': 20, 'Burger da casa': 15, 'Batata rústica': 12, 'Brownie com sorvete': 8 };
    for (const [n, t] of Object.entries(tempos)) db.prepare('UPDATE produtos SET tempo_preparo = ? WHERE nome = ?').run(t, n);
    db.exec(CONVERTER_ESTOQUE);
    db.prepare("INSERT INTO auditoria (quando, quem, acao, objeto) VALUES (?, 'sistema', 'dados_iniciais', 'banco')").run(agora);
  }
  return db;
}

module.exports = { SCHEMA, migrar, abrir, hashPin, confereHash, normalizarLogin, loginLivre, VERSAO_ATUAL };

},
"/src/regras"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Regras do restaurante. Tudo que envolve preço, saldo, estoque e permissão é decidido aqui, no servidor.
const crypto = require('node:crypto');

class Falha extends Error {
  constructor(status, mensagem) { super(mensagem); this.status = status; }
}

const agora = () => new Date().toISOString();
const reais = (c) => 'R$ ' + (c / 100).toFixed(2).replace('.', ',');
const num = (id) => '#' + String(id).padStart(4, '0');

function criarRegras(db, avisar = () => {}) {
  const cache = new Map();
  const q = (sql) => { let st = cache.get(sql); if (!st) { st = db.prepare(sql); cache.set(sql, st); } return st; };
  const nomeMesa = (id) => id == null ? 'Retirada' : 'Mesa ' + (q('SELECT identificador FROM mesas WHERE id = ?').get(id)?.identificador ?? String(id).padStart(2, '0'));

  const ganchos = { quitacao: [], liberacao: [], tarefa: [], itemVendido: [], cancelamento: [], recebimento: [] };
  const notificarRecebimento = (id) => { const rec = q('SELECT * FROM recebimentos WHERE id = ?').get(Number(id)); for (const g of ganchos.recebimento) g(rec); };
  function tx(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const r = fn();
      db.exec('COMMIT');
      avisar();
      return r;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
  function auditar(quem, acao, objeto, detalhe = '') {
    q('INSERT INTO auditoria (quando, quem, acao, objeto, detalhe) VALUES (?,?,?,?,?)')
      .run(agora(), quem, acao, objeto, typeof detalhe === 'string' ? detalhe : JSON.stringify(detalhe));
  }
  const quemEquipe = (u) => `${u.papel}:${u.id}:${u.nome}`;

  // ---------- Leitura básica ----------
  const turnoAberto = () => q('SELECT * FROM turnos WHERE fechado_em IS NULL').get();
  const mesaPorToken = (token) => {
    const m = q('SELECT * FROM mesas WHERE token = ?').get(String(token || ''));
    if (!m) throw new Falha(404, 'Este link de mesa não é válido. Leia novamente o QR da mesa.');
    if (!m.ativa) throw new Falha(410, 'Esta mesa está fora de uso no momento. Chame o garçom.');
    return m;
  };
  const ocupacaoAberta = (mesaId) => q('SELECT * FROM ocupacoes WHERE mesa_id = ? AND encerrada_em IS NULL').get(mesaId);
  function garantirOcupacao(mesaId) {
    let o = ocupacaoAberta(mesaId);
    if (!o) {
      q('INSERT INTO ocupacoes (mesa_id, aberta_em) VALUES (?,?)').run(mesaId, agora());
      o = ocupacaoAberta(mesaId);
      auditar('sistema', 'ocupacao_aberta', nomeMesa(mesaId), { ocupacao: o.id });
    }
    return o;
  }
  const pedido = (id) => q('SELECT * FROM pedidos WHERE id = ?').get(Number(id));
  const itensDo = (pedidoId) => q(`SELECT i.*, t.id AS tarefa_id, t.status AS tarefa_status
      FROM itens i LEFT JOIN tarefas t ON t.item_id = i.id WHERE i.pedido_id = ? ORDER BY i.id`).all(pedidoId);
  const pagoDo = (pedidoId) => q('SELECT COALESCE(SUM(valor),0) AS s FROM recebimentos WHERE pedido_id = ? AND em_ajuste = 0').get(pedidoId).s;
  const nomeEquipe = (id) => (id ? q('SELECT nome FROM equipe WHERE id = ?').get(id)?.nome : null) || null;

  function saldo(p) {
    const pago = pagoDo(p.id);
    return { total: p.total, pago, saldo: Math.max(0, p.total - pago), excedente: Math.max(0, pago - p.total) };
  }

  // Quitação: no primeiro momento em que os recebimentos cobrem o total,
  // grava a quitação e libera cada item uma única vez (item_id é UNIQUE em tarefas).
  function quitarSeCoberto(pedidoId, quem) {
    const p = pedido(pedidoId);
    if (p.status !== 'aguardando_pagamento') return false;
    if (pagoDo(p.id) < p.total) return false;
    const t = agora();
    const mudou = q("UPDATE pedidos SET status = 'pago', quitado_em = ? WHERE id = ? AND status = 'aguardando_pagamento'").run(t, p.id);
    if (mudou.changes !== 1) return false;
    const ins = q("INSERT OR IGNORE INTO tarefas (pedido_id, item_id, destino, status, liberada_em, atualizada_em) VALUES (?,?,?,?,?,?)");
    // Na retirada, bebida pronta já fica separada no balcão; na mesa, o garçom pega na geladeira.
    for (const i of q('SELECT * FROM itens WHERE pedido_id = ?').all(p.id)) ins.run(p.id, i.id, i.destino, p.canal === 'retirada' && i.destino === 'salao' ? 'pronto' : 'na_fila', t, t);
    q("UPDATE chamados SET status = 'concluido', concluido_em = ? WHERE pedido_id = ? AND tipo = 'pagamento' AND status <> 'concluido'").run(t, p.id);
    auditar(quem, 'pedido_quitado', num(p.id), { total: p.total });
    for (const g of ganchos.quitacao) g(pedido(p.id), quem);
    return true;
  }

  // ---------- Cliente ----------
  function cardapio() {
    return q('SELECT id, nome, categoria, descricao, preco, destino, disponivel, estoque, tempo_preparo FROM produtos ORDER BY categoria = \'Bebidas\', categoria, nome').all()
      .map((p) => {
        const v = api.estoqueVirtual(p.id);
        const estoque = v === undefined ? p.estoque : v;
        return { ...p, estoque, porInsumos: v !== undefined, disponivel: !!p.disponivel, esgotado: estoque === 0, podeVender: !!p.disponivel && estoque !== 0 };
      });
  }

  // Confere itens, disponibilidade, estoque e preço no servidor.
  function montarVenda(itens) {
    if (!Array.isArray(itens) || !itens.length) throw new Falha(400, 'Escolha pelo menos um item.');
    if (itens.length > 40) throw new Falha(400, 'Pedido grande demais. Divida em dois pedidos.');
    const linhas = new Map();
    for (const it of itens) {
      const id = Number(it.produto_id), n = Number(it.qtd);
      if (!Number.isInteger(id) || !Number.isInteger(n) || n < 1 || n > 30) throw new Falha(400, 'Quantidade inválida.');
      // O mesmo produto com observações diferentes fica em linhas separadas; o estoque confere a soma.
      const obs = String(it.observacao ?? '').trim().slice(0, 140);
      const chave = id + '|' + obs;
      const l = linhas.get(chave) || { id, obs, n: 0 };
      l.n += n;
      linhas.set(chave, l);
    }
    let total = 0;
    const venda = [], porProduto = new Map();
    for (const { id, obs, n: qtdLinha } of linhas.values()) {
      const n = (porProduto.get(id) || 0) + qtdLinha;
      porProduto.set(id, n);
      const p = q('SELECT * FROM produtos WHERE id = ?').get(id);
      if (!p) throw new Falha(400, 'Um item do pedido não existe mais.');
      if (!p.disponivel) throw new Falha(409, `${p.nome} está indisponível agora. Remova do pedido.`);
      if (p.estoque !== null && p.estoque < n) throw new Falha(409, p.estoque === 0 ? `${p.nome} esgotou. Remova do pedido.` : `Restam ${p.estoque} de ${p.nome}. Ajuste a quantidade.`);
      total += p.preco * qtdLinha;
      venda.push({ p, n: qtdLinha, obs });
    }
    api.conferirInsumos(venda);
    return { total, venda };
  }
  function inserirItens(pid, venda) {
    const insI = q('INSERT INTO itens (pedido_id, produto_id, nome, preco, qtd, destino, observacao) VALUES (?,?,?,?,?,?,?)');
    for (const { p, n, obs } of venda) {
      const r = insI.run(pid, p.id, p.nome, p.preco, n, p.destino, obs || '');
      if (p.estoque !== null) q('UPDATE produtos SET estoque = estoque - ? WHERE id = ?').run(n, p.id);
      for (const g of ganchos.itemVendido) g(pid, Number(r.lastInsertRowid), p, n);
    }
  }

  function criarPedido(sessao, mesaToken, dados, clienteId = null) {
    return criarPedidoNaMesa(mesaPorToken(mesaToken), sessao, dados, 'cliente', null, clienteId);
  }
  function criarPedidoNaMesa(mesa, sessao, { itens, observacao = '', idem }, origem, garcomId, clienteId = null) {
    if (!idem || typeof idem !== 'string' || idem.length > 80) throw new Falha(400, 'Envio sem identificador. Atualize a página e tente de novo.');
    if (!mesa.ativa) throw new Falha(409, 'Esta mesa está fora de uso.');
    return tx(() => {
      const repetido = q('SELECT id FROM pedidos WHERE sessao_cliente = ? AND idem = ?').get(sessao, idem);
      if (repetido) return { pedidoId: repetido.id, repetido: true };
      const turno = turnoAberto();
      if (!turno) throw new Falha(409, 'O restaurante ainda não abriu o turno. Chame o garçom.');
      const { total, venda } = montarVenda(itens);
      const ocup = garantirOcupacao(mesa.id);
      const r = q(`INSERT INTO pedidos (ocupacao_id, mesa_id, turno_id, sessao_cliente, idem, total, status, observacao, criado_em, origem, garcom_id, cliente_id)
        VALUES (?,?,?,?,?,?, 'aguardando_pagamento', ?, ?, ?, ?, ?)`).run(ocup.id, mesa.id, turno.id, sessao, idem, total, String(observacao).slice(0, 300), agora(), origem, garcomId, clienteId);
      const pid = Number(r.lastInsertRowid);
      inserirItens(pid, venda);
      auditar(origem === 'garcom' ? 'garcom:' + garcomId : 'cliente', 'pedido_criado', num(pid), { mesa: mesa.id, total, origem });
      return { pedidoId: pid, repetido: false };
    });
  }

  function pedidoDoCliente(sessao, mesaToken, pedidoId) {
    const mesa = mesaPorToken(mesaToken);
    const ocup = ocupacaoAberta(mesa.id);
    const p = pedido(pedidoId);
    if (!p || !ocup || p.sessao_cliente !== sessao || p.ocupacao_id !== ocup.id) throw new Falha(404, 'Pedido não encontrado nesta visita.');
    return p;
  }

  const meioOnline = (m) => { if (!['pix', 'cartao'].includes(m)) throw new Falha(400, 'Escolha Pix ou cartão.'); return m; };
  function criarPix(sessao, mesaToken, pedidoId, dados) {
    return tx(() => criarPixInterno(pedidoDoCliente(sessao, mesaToken, pedidoId), dados, 'cliente', meioOnline(dados.meio || 'pix')));
  }
  function criarPixGarcom(usuario, pedidoId, dados) {
    return tx(() => {
      const p = pedido(pedidoId);
      if (!p) throw new Falha(404, 'Pedido não encontrado.');
      return criarPixInterno(p, dados, quemEquipe(usuario));
    });
  }
  // Cobrança de teste no provedor simulado (Pix ou cartão). Uma por vez em cada pedido.
  function criarPixInterno(p, { valor, idem }, quem, meio = 'pix') {
    {
      if (p.status !== 'aguardando_pagamento') throw new Falha(409, 'Este pedido não tem saldo a pagar.');
      if (!turnoAberto()) throw new Falha(409, 'O turno está fechado. Chame o garçom.');
      const ja = q("SELECT * FROM tentativas WHERE pedido_id = ? AND status = 'pendente'").get(p.id);
      if (ja) return { tentativa: ja, existente: true };
      if (idem) {
        const rep = q('SELECT * FROM tentativas WHERE pedido_id = ? AND idem = ?').get(p.id, String(idem));
        if (rep) return { tentativa: rep, existente: true };
      }
      const { saldo: s } = saldo(p);
      const v = Number(valor);
      if (!Number.isInteger(v) || v < 1) throw new Falha(400, 'Informe um valor válido.');
      if (v > s) throw new Falha(409, `O valor passa do que falta pagar (${reais(s)}).`);
      const ref = (meio === 'pix' ? 'PIXTESTE-' : 'CARTAOTESTE-') + crypto.randomBytes(6).toString('hex').toUpperCase();
      q("INSERT INTO tentativas (pedido_id, meio, valor, referencia, status, idem, criada_em) VALUES (?, ?, ?, ?, 'pendente', ?, ?)")
        .run(p.id, meio, v, ref, String(idem || ref), agora());
      auditar(quem, meio + '_teste_gerado', num(p.id), { valor: v, ref });
      return { tentativa: q('SELECT * FROM tentativas WHERE referencia = ?').get(ref), existente: false };
    }
  }
  function cancelarPixGarcom(usuario, pedidoId) {
    return tx(() => {
      const r = q("UPDATE tentativas SET status = 'expirada' WHERE pedido_id = ? AND status = 'pendente'").run(Number(pedidoId));
      if (r.changes) auditar(quemEquipe(usuario), 'pix_teste_cancelado', num(pedidoId));
      return { ok: true };
    });
  }

  function cancelarPix(sessao, mesaToken, pedidoId) {
    return tx(() => {
      const p = pedidoDoCliente(sessao, mesaToken, pedidoId);
      const r = q("UPDATE tentativas SET status = 'expirada' WHERE pedido_id = ? AND status = 'pendente'").run(p.id);
      if (r.changes) auditar('cliente', 'pix_teste_cancelado', num(p.id));
      return { ok: true };
    });
  }

  // Simula a notificação do provedor de pagamento (ambiente de teste).
  // Em produção, esta confirmação viria do servidor do provedor, autenticada.
  // Repetir a confirmação não cria outro recebimento nem outro preparo.
  function confirmarPixTeste(referencia) {
    return tx(() => {
      const t = q('SELECT * FROM tentativas WHERE referencia = ?').get(String(referencia || ''));
      if (!t) throw new Falha(404, 'Cobrança de teste não encontrada.');
      if (t.status === 'confirmada') return { repetida: true, pedidoId: t.pedido_id };
      if (t.status === 'recusada') throw new Falha(409, 'Este pagamento já foi recusado. Gere uma nova cobrança.');
      const p = pedido(t.pedido_id);
      const turnoPedido = q('SELECT * FROM turnos WHERE id = ?').get(p.turno_id);
      const aberto = turnoAberto();
      // Pix que chega depois do cancelamento ou do fechamento do turno não muda o histórico:
      // vira um crédito em ajuste, vinculado ao pedido, para a gestão tratar.
      const motivo = p.status === 'cancelado' ? 'pix_tardio_cancelado' : turnoPedido.fechado_em ? 'pix_tardio_turno_fechado' : null;
      const turnoRec = aberto ? aberto.id : p.turno_id;
      q("UPDATE tentativas SET status = 'confirmada', confirmada_em = ? WHERE id = ?").run(agora(), t.id);
      const rec = q('INSERT INTO recebimentos (pedido_id, turno_id, meio, valor, tentativa_id, referencia, criado_em, em_ajuste) VALUES (?,?,?,?,?,?,?,?)')
        .run(p.id, turnoRec, t.meio, t.valor, t.id, t.referencia, agora(), motivo ? 1 : 0);
      const recId = Number(rec.lastInsertRowid);
      notificarRecebimento(recId);
      auditar('provedor-teste', t.meio + '_teste_confirmado', num(p.id), { valor: t.valor, ref: t.referencia, tardio: t.status === 'expirada', motivo });
      if (motivo) {
        q('INSERT INTO ajustes (pedido_id, recebimento_id, turno_id, motivo, valor, criado_em) VALUES (?,?,?,?,?,?)').run(p.id, recId, turnoRec, motivo, t.valor, agora());
        auditar('sistema', 'ajuste_aberto', num(p.id), { motivo, valor: t.valor });
      } else {
        quitarSeCoberto(p.id, 'provedor-teste');
        const ex = saldo(pedido(p.id)).excedente;
        const jaAjustado = q("SELECT COALESCE(SUM(valor),0) AS s FROM ajustes WHERE pedido_id = ? AND motivo = 'excedente'").get(p.id).s;
        if (ex > jaAjustado) {
          q("INSERT INTO ajustes (pedido_id, recebimento_id, turno_id, motivo, valor, criado_em) VALUES (?,?,?, 'excedente', ?, ?)").run(p.id, recId, turnoRec, ex - jaAjustado, agora());
          auditar('sistema', 'ajuste_aberto', num(p.id), { motivo: 'excedente', valor: ex - jaAjustado });
        }
      }
      return { repetida: false, pedidoId: p.id, ajuste: motivo };
    });
  }

  function recusarTeste(referencia) {
    return tx(() => {
      const t = q('SELECT * FROM tentativas WHERE referencia = ?').get(String(referencia || ''));
      if (!t) throw new Falha(404, 'Cobrança de teste não encontrada.');
      if (t.status === 'recusada') return { ok: true, repetida: true };
      if (t.status !== 'pendente') throw new Falha(409, 'Esta cobrança já foi encerrada.');
      q("UPDATE tentativas SET status = 'recusada' WHERE id = ?").run(t.id);
      auditar('provedor-teste', t.meio + '_teste_recusado', num(t.pedido_id), { valor: t.valor, ref: t.referencia });
      return { ok: true };
    });
  }
  // Última cobrança recusada, enquanto nenhuma outra foi tentada depois dela.
  function ultimaRecusa(p) {
    if (p.status !== 'aguardando_pagamento') return null;
    const t = q('SELECT meio, valor, status FROM tentativas WHERE pedido_id = ? ORDER BY id DESC LIMIT 1').get(p.id);
    return t?.status === 'recusada' ? { meio: t.meio, valor: t.valor } : null;
  }

  function chamarGarcom(sessao, mesaToken, { pedidoId, tipo, nota }) {
    const mesa = mesaPorToken(mesaToken);
    return tx(() => {
      const ocup = garantirOcupacao(mesa.id);
      let pid = null;
      if (tipo === 'pagamento') {
        const p = pedidoDoCliente(sessao, mesaToken, pedidoId);
        if (p.status !== 'aguardando_pagamento') throw new Falha(409, 'Este pedido já está pago.');
        pid = p.id;
      } else if (tipo !== 'ajuda') throw new Falha(400, 'Tipo de chamado inválido.');
      const n = nota == null || nota === '' ? null : Number(nota);
      if (n !== null && (!Number.isInteger(n) || n < 1 || n > 100000)) throw new Falha(400, 'Valor da nota inválido.');
      const aberto = q("SELECT * FROM chamados WHERE ocupacao_id = ? AND tipo = ? AND COALESCE(pedido_id,0) = ? AND status <> 'concluido'").get(ocup.id, tipo, pid || 0);
      if (aberto) {
        if (n !== null) q('UPDATE chamados SET nota = ? WHERE id = ?').run(n, aberto.id);
        return { chamadoId: aberto.id, existente: true };
      }
      const r = q("INSERT INTO chamados (mesa_id, ocupacao_id, pedido_id, sessao_cliente, tipo, nota, status, criado_em) VALUES (?,?,?,?,?,?, 'aberto', ?)")
        .run(mesa.id, ocup.id, pid, sessao, tipo, n, agora());
      auditar('cliente', 'chamado_aberto', nomeMesa(mesa.id), { tipo, pedido: pid });
      return { chamadoId: Number(r.lastInsertRowid), existente: false };
    });
  }

  function tarefaParaCliente(status, destino) {
    if (!status) return 'Aguardando pagamento';
    if (status === 'entregue') return 'Entregue';
    if (destino === 'salao') return 'Garçom vai levar';
    return { na_fila: 'Na fila da cozinha', em_preparo: 'Em preparo', pronto: 'Pronto, a caminho' }[status];
  }

  function visaoCliente(sessao, mesaToken) {
    const mesa = mesaPorToken(mesaToken);
    const ocup = ocupacaoAberta(mesa.id);
    const turno = turnoAberto();
    const pedidos = !ocup ? [] : q('SELECT * FROM pedidos WHERE ocupacao_id = ? AND sessao_cliente = ? ORDER BY id').all(ocup.id, sessao).map((p) => {
      const s = saldo(p);
      const itens = itensDo(p.id).map((i) => ({ nome: i.nome, observacao: i.observacao, qtd: i.qtd, preco: i.preco, situacao: p.status === 'cancelado' ? 'Cancelado' : tarefaParaCliente(i.tarefa_status, i.destino), entregue: i.tarefa_status === 'entregue' }));
      const pix = q("SELECT meio, referencia, valor, criada_em FROM tentativas WHERE pedido_id = ? AND status = 'pendente'").get(p.id) || null;
      const ch = q("SELECT * FROM chamados WHERE pedido_id = ? AND tipo = 'pagamento' AND status <> 'concluido'").get(p.id);
      const recebimentos = q('SELECT meio, valor, entregue, troco, criado_em FROM recebimentos WHERE pedido_id = ? ORDER BY id').all(p.id);
      const chamado = ch ? { status: ch.status, garcom: nomeEquipe(ch.assumido_por), nota: ch.nota } : null;
      let proximo;
      if (p.status === 'cancelado') proximo = 'Pedido cancelado pela equipe.';
      else if (p.status === 'aguardando_pagamento') {
        if (pix?.meio === 'cartao') proximo = `Cartão de ${reais(pix.valor)} aguardando a resposta da operadora.`;
        else if (pix) proximo = `Pague o Pix de ${reais(pix.valor)}. A tela atualiza sozinha quando o banco confirmar.`;
        else if (chamado && chamado.status === 'assumido') proximo = `${chamado.garcom} está vindo receber ${reais(s.saldo)}${chamado.nota ? ` (nota de ${reais(chamado.nota)}, troco de ${reais(Math.max(0, chamado.nota - s.saldo))})` : ''}.`;
        else if (chamado) proximo = `Garçom chamado para receber ${reais(s.saldo)}${chamado.nota ? `. Você vai pagar com ${reais(chamado.nota)}` : ''}. Aguarde na mesa.`;
        else proximo = `Escolha como pagar ${reais(s.saldo)}. O preparo começa quando o pedido estiver pago.`;
      } else if (itens.every((i) => i.entregue)) proximo = 'Tudo entregue. Bom apetite!';
      else proximo = 'Pago. Os itens estão sendo preparados e serão levados à mesa.';
      return { id: p.id, numero: num(p.id), status: p.status, total: s.total, pago: s.pago, saldo: s.saldo, observacao: p.observacao, criado_em: p.criado_em, itens, pix, recusa: ultimaRecusa(p), chamado, recebimentos, proximo };
    });
    const abertos = pedidos.filter((p) => p.status === 'aguardando_pagamento');
    const faltaPagar = abertos.reduce((a, p) => a + p.saldo, 0);
    let proximoPasso;
    if (!turno) proximoPasso = 'O restaurante ainda não abriu o turno. Chame o garçom.';
    else if (abertos.length) proximoPasso = abertos[0].proximo;
    else if (pedidos.some((p) => p.status === 'pago' && !p.itens.every((i) => i.entregue))) proximoPasso = 'Seu pedido está sendo preparado. Você pode pedir mais quando quiser.';
    else if (pedidos.some((p) => p.status === 'pago')) proximoPasso = 'Tudo entregue. Bom apetite! Para pedir mais, use o cardápio.';
    else proximoPasso = 'Escolha os itens no cardápio e revise o pedido.';
    const ajuda = ocup ? q("SELECT status, assumido_por FROM chamados WHERE ocupacao_id = ? AND sessao_cliente = ? AND tipo = 'ajuda' AND status <> 'concluido'").get(ocup.id, sessao) : null;
    return {
      mesa: { id: mesa.id, nome: nomeMesa(mesa.id) },
      ocupacao: ocup ? ocup.id : null,
      turnoAberto: !!turno,
      faltaPagar, proximoPasso,
      ajuda: ajuda ? { status: ajuda.status, garcom: nomeEquipe(ajuda.assumido_por) } : null,
      cardapio: cardapio().filter((p) => p.disponivel),
      pedidos,
    };
  }

  // ---------- Garçom ----------
  function assumirChamado(usuario, chamadoId) {
    return tx(() => {
      const r = q("UPDATE chamados SET status = 'assumido', assumido_por = ?, assumido_em = ? WHERE id = ? AND status = 'aberto'").run(usuario.id, agora(), Number(chamadoId));
      const c = q('SELECT * FROM chamados WHERE id = ?').get(Number(chamadoId));
      if (!c) throw new Falha(404, 'Chamado não encontrado.');
      if (r.changes !== 1) {
        if (c.assumido_por === usuario.id && c.status === 'assumido') return { ok: true, jaEraSeu: true };
        throw new Falha(409, c.status === 'concluido' ? 'Este chamado já foi concluído.' : `${nomeEquipe(c.assumido_por)} já assumiu este chamado.`);
      }
      auditar(quemEquipe(usuario), 'chamado_assumido', nomeMesa(c.mesa_id), { chamado: c.id });
      return { ok: true };
    });
  }
  // Colegas que podem receber um chamado transferido.
  const colegas = (usuario) => q("SELECT DISTINCT e.id, e.nome FROM equipe e JOIN equipe_perfis p ON p.equipe_id = e.id WHERE p.papel = 'garcom' AND e.ativo = 1 AND e.id <> ? ORDER BY e.nome").all(usuario.id);
  function transferirChamado(usuario, chamadoId, para) {
    return tx(() => {
      const c = q('SELECT * FROM chamados WHERE id = ?').get(Number(chamadoId));
      if (!c) throw new Falha(404, 'Chamado não encontrado.');
      if (c.status === 'concluido') throw new Falha(409, 'Este chamado já foi concluído.');
      if (c.status !== 'assumido' || c.assumido_por !== usuario.id) throw new Falha(409, 'Só quem está com o chamado pode transferir.');
      const alvo = colegas(usuario).find((x) => x.id === Number(para));
      if (!alvo) throw new Falha(400, 'Escolha um garçom ativo.');
      q('UPDATE chamados SET assumido_por = ?, assumido_em = ? WHERE id = ?').run(alvo.id, agora(), c.id);
      auditar(quemEquipe(usuario), 'chamado_transferido', nomeMesa(c.mesa_id), { chamado: c.id, para: alvo.nome });
      return { ok: true };
    });
  }
  function concluirChamado(usuario, chamadoId) {
    return tx(() => {
      const c = q('SELECT * FROM chamados WHERE id = ?').get(Number(chamadoId));
      if (!c) throw new Falha(404, 'Chamado não encontrado.');
      if (c.tipo === 'pagamento' && c.status !== 'concluido') {
        const p = pedido(c.pedido_id);
        if (p.status === 'aguardando_pagamento') throw new Falha(409, 'Registre o recebimento antes. O pedido ainda tem saldo.');
      }
      q("UPDATE chamados SET status = 'concluido', concluido_em = ?, assumido_por = COALESCE(assumido_por, ?) WHERE id = ?").run(agora(), usuario.id, c.id);
      auditar(quemEquipe(usuario), 'chamado_concluido', nomeMesa(c.mesa_id), { chamado: c.id });
      return { ok: true };
    });
  }

  function receberDinheiro(usuario, pedidoId, { entregue, idem }) {
    return tx(() => {
      if (idem) {
        const rep = q('SELECT * FROM recebimentos WHERE idem = ?').get(String(idem));
        if (rep) return { recebimento: rep, troco: rep.troco, repetido: true };
      }
      const turno = turnoAberto();
      if (!turno) throw new Falha(409, 'Não há turno aberto. Peça à gestão para abrir o turno.');
      const p = pedido(pedidoId);
      if (!p) throw new Falha(404, 'Pedido não encontrado.');
      if (p.status !== 'aguardando_pagamento') throw new Falha(409, 'Este pedido não tem saldo a receber.');
      const { saldo: s } = saldo(p);
      const e = Number(entregue);
      if (!Number.isInteger(e) || e < 1 || e > 1000000) throw new Falha(400, 'Informe o valor recebido do cliente.');
      const valor = Math.min(e, s);
      const troco = e - valor;
      q('INSERT OR IGNORE INTO caixas (turno_id, garcom_id, fundo) VALUES (?,?,0)').run(turno.id, usuario.id);
      const ref = 'DIN-' + crypto.randomBytes(5).toString('hex').toUpperCase();
      const r = q("INSERT INTO recebimentos (pedido_id, turno_id, meio, valor, entregue, troco, garcom_id, referencia, idem, criado_em) VALUES (?,?, 'dinheiro', ?,?,?,?,?,?,?)")
        .run(p.id, turno.id, valor, e, troco, usuario.id, ref, idem ? String(idem) : null, agora());
      auditar(quemEquipe(usuario), 'dinheiro_recebido', num(p.id), { valor, entregue: e, troco });
      q("UPDATE chamados SET assumido_por = COALESCE(assumido_por, ?), status = CASE WHEN status = 'aberto' THEN 'assumido' ELSE status END, assumido_em = COALESCE(assumido_em, ?) WHERE pedido_id = ? AND tipo = 'pagamento' AND status <> 'concluido'").run(usuario.id, agora(), p.id);
      const quitou = quitarSeCoberto(p.id, quemEquipe(usuario));
      return { recebimento: q('SELECT * FROM recebimentos WHERE id = ?').get(Number(r.lastInsertRowid)), troco, quitou, saldo: saldo(pedido(p.id)).saldo };
    });
  }

  // Cartão na maquininha: registro manual de TESTE até a integração com a maquininha da Luna.
  function receberCartao(usuario, pedidoId, { valor, autorizacao, idem }) {
    return tx(() => {
      if (idem) {
        const rep = q('SELECT * FROM recebimentos WHERE idem = ?').get(String(idem));
        if (rep) return { recebimento: rep, repetido: true };
      }
      const turno = turnoAberto();
      if (!turno) throw new Falha(409, 'Não há turno aberto.');
      const p = pedido(pedidoId);
      if (!p) throw new Falha(404, 'Pedido não encontrado.');
      if (p.status !== 'aguardando_pagamento') throw new Falha(409, 'Este pedido não tem saldo a receber.');
      const s = saldo(p).saldo;
      const v = Number(valor);
      if (!Number.isInteger(v) || v < 1) throw new Falha(400, 'Informe o valor passado na maquininha.');
      if (v > s) throw new Falha(409, `O valor passa do que falta pagar (${reais(s)}).`);
      const ref = 'CARTAOTESTE-' + (String(autorizacao || '').replace(/[^\w-]/g, '').slice(0, 20) || crypto.randomBytes(4).toString('hex').toUpperCase()) + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
      const r = q("INSERT INTO recebimentos (pedido_id, turno_id, meio, valor, garcom_id, referencia, idem, criado_em) VALUES (?,?, 'cartao', ?,?,?,?,?)")
        .run(p.id, turno.id, v, usuario.id, ref, idem ? String(idem) : null, agora());
      auditar(quemEquipe(usuario), 'cartao_teste_registrado', num(p.id), { valor: v, ref });
      notificarRecebimento(r.lastInsertRowid);
      const quitou = quitarSeCoberto(p.id, quemEquipe(usuario));
      return { recebimento: q('SELECT * FROM recebimentos WHERE id = ?').get(Number(r.lastInsertRowid)), quitou, saldo: saldo(pedido(p.id)).saldo };
    });
  }

  function criarPedidoGarcom(usuario, mesaId, dados) {
    const mesa = q('SELECT * FROM mesas WHERE id = ?').get(Number(mesaId));
    if (!mesa) throw new Falha(404, 'Mesa não encontrada.');
    return criarPedidoNaMesa(mesa, 'garcom:' + usuario.id, dados, 'garcom', usuario.id);
  }

  const TRANSICOES = {
    cozinha: { cozinha: { na_fila: ['em_preparo'], em_preparo: ['pronto'] } },
    garcom: { salao: { na_fila: ['entregue'] }, cozinha: { pronto: ['entregue'] } },
    gestor: { salao: { na_fila: ['entregue'] }, cozinha: { na_fila: ['em_preparo'], em_preparo: ['pronto'], pronto: ['entregue'] } },
  };
  function mudarTarefa(usuario, tarefaId, novo) {
    const t = q('SELECT * FROM tarefas WHERE id = ?').get(Number(tarefaId));
    if (!t) throw new Falha(404, 'Tarefa não encontrada.');
    if (t.status === novo) return { ok: true, repetido: true };
    const ok = TRANSICOES[usuario.papel]?.[t.destino]?.[t.status]?.includes(novo);
    if (!ok) throw new Falha(409, 'Esta etapa já mudou ou não cabe ao seu perfil. A tela foi atualizada.');
    q('UPDATE tarefas SET status = ?, atualizada_em = ?, atualizada_por = ? WHERE id = ? AND status = ?').run(novo, agora(), usuario.id, t.id, t.status);
    auditar(quemEquipe(usuario), 'tarefa_' + novo, num(t.pedido_id), { tarefa: t.id });
    for (const g of ganchos.tarefa) g(t, novo, usuario);
    return { ok: true };
  }
  const atualizarTarefa = (usuario, tarefaId, novo) => tx(() => mudarTarefa(usuario, tarefaId, novo));
  // A cozinha trabalha por pedido: inicia ou termina todos os pratos dele de uma vez.
  function atualizarPedidoCozinha(usuario, pedidoId, novo) {
    const de = { em_preparo: 'na_fila', pronto: 'em_preparo' }[novo];
    if (!de) throw new Falha(400, 'Etapa inválida.');
    return tx(() => {
      const alvo = q("SELECT id FROM tarefas WHERE pedido_id = ? AND destino = 'cozinha' AND status = ? ORDER BY id").all(Number(pedidoId), de);
      for (const t of alvo) mudarTarefa(usuario, t.id, novo);
      return { ok: true, itens: alvo.length, repetido: !alvo.length };
    });
  }

  function cancelarPedido(usuario, pedidoId) {
    return tx(() => {
      const p = pedido(pedidoId);
      if (!p) throw new Falha(404, 'Pedido não encontrado.');
      if (p.status !== 'aguardando_pagamento') throw new Falha(409, p.status === 'pago' ? 'Pedido já pago não se cancela: peça à gestão o estorno (em Relatórios, abra o pedido e use Estornar pedido).' : 'Este pedido já foi cancelado.');
      if (pagoDo(p.id) > 0) throw new Falha(409, 'Este pedido já tem recebimento. Peça à gestão o estorno (em Relatórios, abra o pedido e use Estornar pedido).');
      q("UPDATE pedidos SET status = 'cancelado', cancelado_por = ? WHERE id = ?").run(usuario.id, p.id);
      for (const i of q('SELECT * FROM itens WHERE pedido_id = ?').all(p.id)) q('UPDATE produtos SET estoque = estoque + ? WHERE id = ? AND estoque IS NOT NULL').run(i.qtd, i.produto_id);
      q("UPDATE tentativas SET status = 'expirada' WHERE pedido_id = ? AND status = 'pendente'").run(p.id);
      q("UPDATE chamados SET status = 'concluido', concluido_em = ? WHERE pedido_id = ? AND status <> 'concluido'").run(agora(), p.id);
      for (const g of ganchos.cancelamento) g(p, usuario);
      auditar(quemEquipe(usuario), 'pedido_cancelado', num(p.id));
      return { ok: true };
    });
  }

  function pendenciasDaOcupacao(ocupId) {
    const motivos = [];
    for (const p of q("SELECT * FROM pedidos WHERE ocupacao_id = ? AND status <> 'cancelado'").all(ocupId)) {
      const s = saldo(p);
      if (p.status === 'aguardando_pagamento') motivos.push(`Pedido ${num(p.id)} ainda tem ${reais(s.saldo)} a pagar.`);
      const falta = q("SELECT COUNT(*) AS n FROM tarefas WHERE pedido_id = ? AND status <> 'entregue'").get(p.id).n;
      if (falta) motivos.push(`Pedido ${num(p.id)} tem ${falta} item(ns) sem entrega registrada.`);
    }
    return motivos;
  }

  function liberarMesa(usuario, mesaId) {
    return tx(() => {
      const ocup = ocupacaoAberta(Number(mesaId));
      if (!ocup) return { ok: true, jaLivre: true };
      const motivos = pendenciasDaOcupacao(ocup.id);
      if (motivos.length) throw new Falha(409, 'A mesa não pode ser liberada: ' + motivos.join(' ') + ' Regularize ou peça à gestão.');
      q('UPDATE ocupacoes SET encerrada_em = ?, encerrada_por = ? WHERE id = ?').run(agora(), usuario.id, ocup.id);
      q("UPDATE chamados SET status = 'concluido', concluido_em = ? WHERE ocupacao_id = ? AND status <> 'concluido'").run(agora(), ocup.id);
      auditar(quemEquipe(usuario), 'mesa_liberada', nomeMesa(ocup.mesa_id), { ocupacao: ocup.id });
      for (const g of ganchos.liberacao) g(ocup.mesa_id, usuario);
      return { ok: true };
    });
  }

  function resumoPedidoEquipe(p) {
    const s = saldo(p);
    return {
      id: p.id, numero: num(p.id), status: p.status, total: s.total, pago: s.pago, saldo: s.saldo, excedente: s.excedente,
      observacao: p.observacao, criado_em: p.criado_em, quitado_em: p.quitado_em, origem: p.origem, garcom: nomeEquipe(p.garcom_id),
      recusa: ultimaRecusa(p),
      itens: itensDo(p.id).map((i) => ({ nome: i.nome, observacao: i.observacao, qtd: i.qtd, preco: i.preco, destino: i.destino, tarefa_id: i.tarefa_id, tarefa_status: i.tarefa_status })),
      pixPendente: q("SELECT meio, valor, referencia FROM tentativas WHERE pedido_id = ? AND status = 'pendente'").get(p.id) || null,
      recebimentos: q('SELECT r.id, r.meio, r.valor, r.entregue, r.troco, r.referencia, r.criado_em, r.em_ajuste, e.nome AS garcom FROM recebimentos r LEFT JOIN equipe e ON e.id = r.garcom_id WHERE r.pedido_id = ? ORDER BY r.id').all(p.id),
    };
  }

  function visaoGarcom(usuario) {
    const turno = turnoAberto();
    const reservasHoje = api.reservasDoSalao();
    const mesas = q('SELECT * FROM mesas ORDER BY CAST(identificador AS INTEGER), identificador').all().filter((m) => api.mesaNoSalaoAgora(m) || ocupacaoAberta(m.id)).map((m) => {
      const o = ocupacaoAberta(m.id);
      const reservas = reservasHoje.filter((r) => r.mesas.some((x) => x.id === m.id)).map((r) => ({ id: r.id, codigo: r.codigo, nome: r.nome, pessoas: r.pessoas, inicio: r.inicio, status: r.status, atrasada: r.atrasada, unidaCom: r.mesas.filter((x) => x.id !== m.id).map((x) => x.nome) }));
      const pedidos = o ? q('SELECT * FROM pedidos WHERE ocupacao_id = ? ORDER BY id').all(o.id).map(resumoPedidoEquipe) : [];
      return { id: m.id, nome: nomeMesa(m.id), ambiente: m.ambiente, lugares: m.lugares, evento_id: m.evento_id, reservas, ocupacao: o ? o.id : null, aberta_em: o?.aberta_em || null, pedidos,
        faltaPagar: pedidos.filter((p) => p.status === 'aguardando_pagamento').reduce((a, p) => a + p.saldo, 0),
        pendencias: o ? pendenciasDaOcupacao(o.id) : [] };
    });
    const chamados = q("SELECT c.*, e.nome AS garcom FROM chamados c LEFT JOIN equipe e ON e.id = c.assumido_por WHERE c.status <> 'concluido' ORDER BY c.id").all().map((c) => {
      const p = c.pedido_id ? pedido(c.pedido_id) : null;
      return { id: c.id, mesa: nomeMesa(c.mesa_id), mesa_id: c.mesa_id, tipo: c.tipo, status: c.status, garcom: c.garcom, meu: c.assumido_por === usuario.id, nota: c.nota, criado_em: c.criado_em,
        pedido: p ? { id: p.id, numero: num(p.id), saldo: saldo(p).saldo } : null };
    });
    const entregas = q(`SELECT t.id, t.status, t.destino, t.liberada_em, i.nome, i.qtd, i.observacao AS item_obs, p.id AS pedido_id, p.mesa_id, p.observacao
      FROM tarefas t JOIN itens i ON i.id = t.item_id JOIN pedidos p ON p.id = t.pedido_id
      WHERE p.canal = 'mesa' AND p.status <> 'cancelado' AND ((t.destino = 'salao' AND t.status = 'na_fila') OR (t.destino = 'cozinha' AND t.status = 'pronto')) ORDER BY t.liberada_em, t.id`).all()
      .map((t) => ({ ...t, mesa: nomeMesa(t.mesa_id), numero: num(t.pedido_id) }));
    return { usuario: { nome: usuario.nome, papel: usuario.papel }, turno: turno ? { id: turno.id, aberto_em: turno.aberto_em } : null, chamados, mesas, entregas,
      colegas: colegas(usuario), caixa: api.meuCaixa(usuario), cardapio: cardapio().filter((p) => p.disponivel), reservas: reservasHoje, retiradas: api.listarRetiradas() };
  }

  // ---------- Caixa (recebe qualquer pedido em aberto; confere só se a política permitir) ----------
  function visaoCaixa(usuario) {
    const turno = turnoAberto();
    const local = (p) => (p.canal === 'retirada' ? 'Retirada ' + p.codigo : nomeMesa(p.mesa_id));
    const abertos = q("SELECT * FROM pedidos WHERE status = 'aguardando_pagamento' ORDER BY id").all()
      .map((p) => ({ ...resumoPedidoEquipe(p), canal: p.canal, mesa_id: p.mesa_id, codigo: p.codigo, nome: p.nome_cliente, mesa: local(p) }));
    const podeConferir = configNum('caixa_pode_conferir', 0) === 1;
    const recebidos = !turno ? [] : q('SELECT r.id, r.meio, r.valor, r.troco, r.criado_em, r.pedido_id, p.mesa_id, p.canal, p.codigo FROM recebimentos r JOIN pedidos p ON p.id = r.pedido_id WHERE r.turno_id = ? AND r.garcom_id = ? AND r.em_ajuste = 0 ORDER BY r.id DESC LIMIT 40').all(turno.id, usuario.id)
      .map((r) => ({ ...r, numero: num(r.pedido_id), mesa: local(r) }));
    return { usuario: { nome: usuario.nome, papel: usuario.papel }, turno: turno ? { id: turno.id, aberto_em: turno.aberto_em } : null, abertos, recebidos,
      caixa: api.meuCaixa(usuario), retiradas: api.listarRetiradas(), cardapio: cardapio().filter((p) => p.disponivel),
      podeConferir, caixas: podeConferir && turno ? api.relatorio(turno.id).caixas.filter((c) => c.garcom_id !== usuario.id) : [] };
  }

  // ---------- Cozinha (sem acesso a valores) ----------
  function visaoCozinha(usuario) {
    const tarefas = q(`SELECT t.id, t.status, t.liberada_em, t.atualizada_em, i.nome, i.qtd, i.observacao AS item_obs, p.id AS pedido_id, p.mesa_id, p.observacao, p.canal, p.nome_cliente, p.codigo, p.previsao_em
      FROM tarefas t JOIN itens i ON i.id = t.item_id JOIN pedidos p ON p.id = t.pedido_id
      WHERE t.destino = 'cozinha' AND p.status <> 'cancelado' AND (t.status IN ('na_fila','em_preparo') OR (t.status = 'pronto' AND t.atualizada_em > ?))
      ORDER BY t.liberada_em, t.id`).all(new Date(Date.now() - 30 * 60000).toISOString())
      .map((t) => ({ ...t, mesa: t.canal === 'retirada' ? `Retirada ${t.codigo} · ${t.nome_cliente}` : nomeMesa(t.mesa_id), numero: num(t.pedido_id) }));
    return { usuario: { nome: usuario.nome, papel: usuario.papel }, tarefas };
  }

  // ---------- Gestão ----------
  function validarProduto(d, parcial) {
    const out = {};
    if (!parcial || d.nome !== undefined) { const n = String(d.nome || '').trim(); if (n.length < 2 || n.length > 60) throw new Falha(400, 'Nome do produto deve ter de 2 a 60 caracteres.'); out.nome = n; }
    if (!parcial || d.categoria !== undefined) { const c = String(d.categoria || '').trim(); if (c.length < 2 || c.length > 30) throw new Falha(400, 'Informe a categoria.'); out.categoria = c; }
    if (d.descricao !== undefined) out.descricao = String(d.descricao || '').slice(0, 140);
    if (!parcial || d.preco !== undefined) { const p = Number(d.preco); if (!Number.isInteger(p) || p < 1 || p > 1000000) throw new Falha(400, 'Preço inválido.'); out.preco = p; }
    if (!parcial || d.destino !== undefined) { if (!['cozinha', 'salao'].includes(d.destino)) throw new Falha(400, 'Escolha onde o item é preparado.'); out.destino = d.destino; }
    if (d.disponivel !== undefined) out.disponivel = d.disponivel ? 1 : 0;
    if (d.tempo_preparo !== undefined && d.tempo_preparo !== '' && d.tempo_preparo !== null) { const t = Number(d.tempo_preparo); if (!Number.isInteger(t) || t < 0 || t > 240) throw new Falha(400, 'Tempo de preparo deve ser de 0 a 240 minutos.'); out.tempo_preparo = t; }
    if (d.estoque !== undefined) {
      if (d.estoque === null || d.estoque === '') out.estoque = null;
      else { const e = Number(d.estoque); if (!Number.isInteger(e) || e < 0 || e > 100000) throw new Falha(400, 'Estoque inválido.'); out.estoque = e; }
    }
    return out;
  }
  function criarProduto(usuario, dados) {
    const d = validarProduto(dados, false);
    return tx(() => {
      const r = q('INSERT INTO produtos (nome, categoria, descricao, preco, destino, disponivel, estoque, tempo_preparo, atualizado_em) VALUES (?,?,?,?,?,?,?,?,?)')
        .run(d.nome, d.categoria, d.descricao || '', d.preco, d.destino, d.disponivel ?? 1, d.estoque ?? null, d.tempo_preparo ?? (d.destino === 'cozinha' ? 15 : 0), agora());
      auditar(quemEquipe(usuario), 'produto_criado', d.nome, d);
      return { id: Number(r.lastInsertRowid) };
    });
  }
  function editarProduto(usuario, id, dados) {
    const d = validarProduto(dados, true);
    return tx(() => {
      const p = q('SELECT * FROM produtos WHERE id = ?').get(Number(id));
      if (!p) throw new Falha(404, 'Produto não encontrado.');
      if (d.estoque != null && q('SELECT 1 FROM ficha_tecnica WHERE produto_id = ?').get(p.id)) throw new Falha(409, 'O estoque deste produto é controlado pelos insumos da ficha técnica. Use Estoque para ajustar.');
      const campos = Object.keys(d);
      if (!campos.length) return { ok: true };
      q(`UPDATE produtos SET ${campos.map((c) => c + ' = ?').join(', ')}, atualizado_em = ? WHERE id = ?`).run(...campos.map((c) => d[c]), agora(), p.id);
      auditar(quemEquipe(usuario), 'produto_alterado', p.nome, { antes: Object.fromEntries(campos.map((c) => [c, p[c]])), depois: d });
      return { ok: true };
    });
  }

  function visaoGestor(usuario, base) {
    const t = turnoAberto();
    return {
      usuario: { nome: usuario.nome, papel: usuario.papel },
      produtos: cardapio(),
      garcons: api.quemRecebe(),
      turno: t ? api.relatorio(t.id) : null,
      operacao: api.operacaoAgora(),
      turnos: q('SELECT id, aberto_em, fechado_em FROM turnos ORDER BY id DESC LIMIT 30').all(),
      mesas: api.listarMesas(base),
      equipe: api.listarEquipe(),
      ajustes: api.ajustesPendentes(),
      eventos: api.listarEventos(),
      politicas: api.politicas(),
      retiradas: api.listarRetiradas(),
      reservasHoje: api.reservasDoSalao(),
    };
  }

  // ---------- Sessões ----------
  // Login e contas ficam em modulos/acesso.js. Aqui, só o aparelho anônimo que leu o QR da mesa.
  function sessaoCliente(token) {
    if (token) {
      const s = q("SELECT * FROM sessoes WHERE token = ? AND tipo = 'cliente' AND cliente_id IS NULL AND revogada = 0 AND expira_em > ?").get(token, agora());
      if (s) return { token, nova: false };
    }
    const novo = crypto.randomBytes(24).toString('base64url');
    q("INSERT INTO sessoes (token, tipo, criada_em, expira_em) VALUES (?, 'cliente', ?, ?)").run(novo, agora(), new Date(Date.now() + 24 * 3600e3).toISOString());
    return { token: novo, nova: true };
  }

  const api = {
    Falha, cardapio, criarPedido, criarPix, cancelarPix, confirmarPixTeste, chamarGarcom, visaoCliente, assumirChamado, concluirChamado, receberDinheiro, atualizarTarefa, cancelarPedido, liberarMesa, visaoGarcom, visaoCozinha, visaoGestor, sessaoCliente, recusarTeste, transferirChamado, atualizarPedidoCozinha, visaoCaixa,
    criarProduto, editarProduto, criarPixGarcom, cancelarPixGarcom, receberCartao, criarPedidoGarcom,
  };
  const config = (chave, padrao) => { const v = q('SELECT valor FROM config WHERE chave = ?').get(chave)?.valor; return v === undefined ? padrao : v; };
  const configNum = (chave, padrao = 0) => Number(config(chave, padrao));
  const ctx = { criarPixInterno, config, configNum, ganchos, montarVenda, inserirItens, db, q, tx, auditar, quemEquipe, agora, nomeMesa, nomeEquipe, num, reais, Falha, pedido, saldo, turnoAberto, ocupacaoAberta,
    garantirOcupacao, quitarSeCoberto, resumoPedidoEquipe, cardapio, api };
  Object.assign(api, require('./modulos/acesso')(ctx), require('./modulos/operacao')(ctx), require('./modulos/caixa')(ctx), require('./modulos/estabelecimento')(ctx));
  Object.assign(api, require('./modulos/reservas')(ctx), require('./modulos/retirada')(ctx));
  Object.assign(api, require('./modulos/estoque')(ctx), require('./modulos/financeiro')(ctx), require('./modulos/relatorios')(ctx), require('./modulos/estornos')(ctx));
  return api;

}

module.exports = { criarRegras, Falha };

},
"/src/qr"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Gerador de QR Code sem dependências (modo byte, correção M, versões 1 a 10), segundo a ISO/IEC 18004.
// Usado para imprimir o QR de cada mesa. Saída: matriz de módulos ou SVG.

const ECC_POR_BLOCO = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOCOS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];

function gfMul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
  return z;
}
function rsDivisor(grau) {
  const r = new Array(grau).fill(0);
  r[grau - 1] = 1;
  let raiz = 1;
  for (let i = 0; i < grau; i++) {
    for (let j = 0; j < r.length; j++) { r[j] = gfMul(r[j], raiz); if (j + 1 < r.length) r[j] ^= r[j + 1]; }
    raiz = gfMul(raiz, 0x02);
  }
  return r;
}
function rsResto(dados, divisor) {
  const r = divisor.map(() => 0);
  for (const b of dados) {
    const f = b ^ r.shift();
    r.push(0);
    divisor.forEach((c, i) => { r[i] ^= gfMul(c, f); });
  }
  return r;
}
function modulosBrutos(v) {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
}
const codewordsDados = (v) => Math.floor(modulosBrutos(v) / 8) - ECC_POR_BLOCO[v] * BLOCOS[v];
function posicoesAlinhamento(v) {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2;
  const passo = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2;
  const r = [6];
  for (let p = v * 4 + 10; r.length < n; p -= passo) r.splice(1, 0, p);
  return r;
}

function codificarDados(bytes, v) {
  const bits = [];
  const por = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  por(0b0100, 4);
  por(bytes.length, v <= 9 ? 8 : 16);
  for (const b of bytes) por(b, 8);
  const cap = codewordsDados(v) * 8;
  por(0, Math.min(4, cap - bits.length));
  por(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) por(pad, 8);
  const out = [];
  for (let i = 0; i < bits.length; i += 8) out.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  return out;
}
function intercalar(dados, v) {
  const nBlocos = BLOCOS[v], ecc = ECC_POR_BLOCO[v];
  const brutos = Math.floor(modulosBrutos(v) / 8);
  const curtos = nBlocos - (brutos % nBlocos);
  const tamCurto = Math.floor(brutos / nBlocos);
  const div = rsDivisor(ecc);
  const blocos = [];
  for (let i = 0, k = 0; i < nBlocos; i++) {
    const d = dados.slice(k, k + tamCurto - ecc + (i < curtos ? 0 : 1));
    k += d.length;
    const e = rsResto(d, div);
    if (i < curtos) d.push(0);
    blocos.push(d.concat(e));
  }
  const r = [];
  for (let i = 0; i < blocos[0].length; i++) {
    blocos.forEach((b, j) => { if (i !== tamCurto - ecc || j >= curtos) r.push(b[i]); });
  }
  return r;
}

const MASCARAS = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function bitsFormato(mascara) {
  const d = (0 << 3) | mascara; // nível M = 00
  let r = d;
  for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
  return ((d << 10) | r) ^ 0x5412;
}

function montar(v, codewords, mascara) {
  const n = v * 4 + 17;
  const m = Array.from({ length: n }, () => new Array(n).fill(false));
  const fixo = Array.from({ length: n }, () => new Array(n).fill(false));
  const pos = (x, y, escuro) => { m[y][x] = escuro; fixo[y][x] = true; };
  for (let i = 0; i < n; i++) { pos(6, i, i % 2 === 0); pos(i, 6, i % 2 === 0); }
  const localizador = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= n || y >= n) continue;
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      pos(x, y, dist !== 2 && dist !== 4);
    }
  };
  localizador(3, 3); localizador(n - 4, 3); localizador(3, n - 4);
  const al = posicoesAlinhamento(v);
  for (let i = 0; i < al.length; i++) for (let j = 0; j < al.length; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) pos(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  const formato = (f) => {
    const b = (i) => ((f >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) pos(8, i, b(i));
    pos(8, 7, b(6)); pos(8, 8, b(7)); pos(7, 8, b(8));
    for (let i = 9; i < 15; i++) pos(14 - i, 8, b(i));
    for (let i = 0; i < 8; i++) pos(n - 1 - i, 8, b(i));
    for (let i = 8; i < 15; i++) pos(8, n - 15 + i, b(i));
    pos(8, n - 8, true);
  };
  formato(0); // reserva as posições
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const bits = (v << 12) | r;
    for (let i = 0; i < 18; i++) {
      const b = ((bits >>> i) & 1) === 1, a = n - 11 + (i % 3), c = Math.floor(i / 3);
      pos(a, c, b); pos(c, a, b);
    }
  }
  let i = 0;
  for (let dir = n - 1; dir >= 1; dir -= 2) {
    if (dir === 6) dir = 5;
    for (let vert = 0; vert < n; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = dir - j, subindo = ((dir + 1) & 2) === 0, y = subindo ? n - 1 - vert : vert;
        if (!fixo[y][x] && i < codewords.length * 8) { m[y][x] = ((codewords[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
      }
    }
  }
  const f = MASCARAS[mascara];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixo[y][x] && f(x, y)) m[y][x] = !m[y][x];
  formato(bitsFormato(mascara));
  return m;
}

// Penalidade (regras 1 a 4 da norma) para escolher a máscara mais legível.
function penalidade(m) {
  const n = m.length;
  let p = 0;
  const linhas = (get) => {
    for (let a = 0; a < n; a++) {
      let cor = get(a, 0), run = 1;
      const seq = [get(a, 0)];
      for (let b = 1; b < n; b++) {
        const c = get(a, b);
        seq.push(c);
        if (c === cor) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { cor = c; run = 1; }
      }
      const s = seq.map((x) => (x ? 1 : 0)).join('');
      for (const padrao of ['10111010000', '00001011101']) for (let k = s.indexOf(padrao); k !== -1; k = s.indexOf(padrao, k + 1)) p += 40;
    }
  };
  linhas((a, b) => m[a][b]);
  linhas((a, b) => m[b][a]);
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3; }
  const escuros = m.flat().filter(Boolean).length;
  p += Math.floor(Math.abs(escuros * 20 - n * n * 10) / (n * n)) * 10;
  return p;
}

function gerarQR(texto) {
  const bytes = [...Buffer.from(String(texto), 'utf8')];
  let v = 1;
  while (v <= 10 && codewordsDados(v) * 8 < 4 + (v <= 9 ? 8 : 16) + bytes.length * 8) v++;
  if (v > 10) throw new Error('Texto longo demais para o QR.');
  const codewords = intercalar(codificarDados(bytes, v), v);
  let melhor = null;
  for (let k = 0; k < 8; k++) {
    const m = montar(v, codewords, k);
    const pen = penalidade(m);
    if (!melhor || pen < melhor.pen) melhor = { m, pen, mascara: k };
  }
  return { versao: v, mascara: melhor.mascara, modulos: melhor.m };
}

function qrSVG(texto, { margem = 4, escala = 8 } = {}) {
  const { modulos } = gerarQR(texto);
  const n = modulos.length, t = n + margem * 2;
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (modulos[y][x]) d += `M${x + margem},${y + margem}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" width="${t * escala}" height="${t * escala}" shape-rendering="crispEdges" role="img"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

module.exports = { gerarQR, qrSVG, _interno: { gfMul, rsDivisor, rsResto, bitsFormato, codewordsDados, posicoesAlinhamento, intercalar, codificarDados, MASCARAS } };

},
"/src/copias"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Cópias de segurança do banco (VACUUM INTO) e restauração conferida. Nada é apagado: o banco substituído também vira cópia.
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const pastaDe = (arquivo) => path.join(path.dirname(arquivo), 'copias');
const carimbo = () => new Date().toISOString().replace(/[:.]/g, '-');

function gravarCopia(db, arquivo, rotulo) {
  const pasta = pastaDe(arquivo);
  fs.mkdirSync(pasta, { recursive: true });
  const nome = `${path.basename(arquivo, '.db')}-${rotulo}-${carimbo()}.db`;
  db.exec(`VACUUM INTO '${path.join(pasta, nome).replace(/'/g, "''")}'`);
  return nome;
}

function listarCopias(arquivo) {
  const pasta = pastaDe(arquivo);
  if (!fs.existsSync(pasta)) return [];
  return fs.readdirSync(pasta).filter((n) => n.endsWith('.db')).map((n) => {
    const st = fs.statSync(path.join(pasta, n));
    return { nome: n, data: st.mtime.toISOString(), tamanho: st.size };
  }).sort((a, b) => (a.data < b.data ? 1 : -1));
}

// Confere se o arquivo é um banco do Kamarote íntegro. Devolve um resumo.
function conferir(arquivoCopia) {
  const db = new DatabaseSync(arquivoCopia, { readOnly: true });
  try {
    const ok = db.prepare('PRAGMA integrity_check').get();
    if (Object.values(ok)[0] !== 'ok') throw new Error('A cópia está corrompida: ' + Object.values(ok)[0]);
    const v = db.prepare("SELECT valor FROM config WHERE chave = 'versao_esquema'").get();
    const n = (t) => { try { return db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n; } catch { return null; } };
    return { versao: v ? Number(v.valor) : 1, pedidos: n('pedidos'), recebimentos: n('recebimentos'), turnos: n('turnos'), mesas: n('mesas') };
  } catch (e) {
    if (/no such table/.test(e.message)) throw new Error('O arquivo não é um banco do Kamarote.');
    throw e;
  } finally { db.close(); }
}

// Restaura: confere a cópia, guarda o banco atual em copias/ e coloca a cópia no lugar. O sistema deve estar parado.
function restaurar(arquivo, nomeCopia) {
  const origem = path.isAbsolute(nomeCopia) ? nomeCopia : path.join(pastaDe(arquivo), path.basename(nomeCopia));
  if (!fs.existsSync(origem)) throw new Error('Cópia não encontrada: ' + origem);
  const resumo = conferir(origem);
  let guardado = null;
  if (fs.existsSync(arquivo)) {
    const atual = new DatabaseSync(arquivo);
    try { guardado = gravarCopia(atual, arquivo, 'antes-de-restaurar'); } finally { atual.close(); }
  }
  for (const ext of ['-wal', '-shm']) if (fs.existsSync(arquivo + ext)) fs.rmSync(arquivo + ext);
  fs.copyFileSync(origem, arquivo);
  return { resumo, guardado };
}

module.exports = { gravarCopia, listarCopias, conferir, restaurar };

if (require.main === module) {
  const nome = process.argv[2];
  const ensaio = process.argv.includes('--ensaio');
  const arquivo = process.env.KL_DB || path.join(__dirname, '..', 'dados', ensaio ? 'ensaio.db' : 'kamarote.db');
  if (!nome) {
    console.log('Uso: npm run restaurar -- <arquivo-da-copia.db>\n\nCópias disponíveis (mais recente primeiro):');
    for (const c of listarCopias(arquivo)) console.log(`  ${c.nome}  (${new Date(c.data).toLocaleString('pt-BR')})`);
    process.exit(0);
  }
  try {
    const { resumo, guardado } = restaurar(arquivo, nome);
    console.log(`Cópia conferida e restaurada em ${arquivo}`);
    console.log(`  versão ${resumo.versao} · ${resumo.mesas} mesas · ${resumo.turnos} turnos · ${resumo.pedidos} pedidos · ${resumo.recebimentos} recebimentos`);
    if (guardado) console.log(`O banco que estava em uso foi guardado como copias/${guardado}`);
    console.log('Agora abra o sistema com: npm start');
  } catch (e) { console.error('Não restaurei: ' + e.message); process.exit(1); }
}

},
"/src/modulos/acesso"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Login único da plataforma: a mesma entrada para gestão, caixa, garçom, cozinha e cliente.
// Uma sessão por aparelho; a cada chamada o servidor decide as áreas pelos perfis da pessoa.
const crypto = require('node:crypto');
const { hashPin, confereHash, normalizarLogin } = require('../db');

const NOME_PAPEL = { gestor: 'Gestão', caixa: 'Caixa', garcom: 'Garçom', cozinha: 'Cozinha' };
const HORAS_EQUIPE = 14, DIAS_CLIENTE = 30;
const JANELA_MIN = 10, MAX_POR_LOGIN = 5, MAX_POR_IP = 30;
const HASH_FALSO = hashPin(crypto.randomBytes(8).toString('hex'));

const resumo = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');
function nomeAparelho(ua = '') {
  const so = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Celular Android' : 'Tablet Android') : /Windows/.test(ua) ? 'Computador Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Computador Linux' : 'Aparelho';
  const nav = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return nav ? `${so}, ${nav}` : so;
}
// PIN de 4 a 8 números só para garçom, cozinha e caixa. Gestão e clientes usam senha de 8 ou mais.
function validarSenha(senha, { aceitaPin = false } = {}) {
  const s = String(senha ?? '');
  if (aceitaPin && /^\d{4,8}$/.test(s)) return s;
  return s.length >= 8 && s.length <= 72 ? s : null;
}

module.exports = function acesso(ctx) {
  const { q, tx, auditar, quemEquipe, agora, Falha, num, nomeMesa, api } = ctx;
  const soDigitos = (t) => String(t ?? '').replace(/\D/g, '');
  const perfisDe = (id) => q('SELECT papel FROM equipe_perfis WHERE equipe_id = ?').all(id).map((x) => x.papel);
  // A gestão entra em todas as áreas; as demais pessoas, só nos perfis que receberam.
  const areasDe = (perfis) => Object.keys(NOME_PAPEL).filter((p) => perfis.includes('gestor') || perfis.includes(p));
  const coluna = (u) => (u.tipo === 'equipe' ? 'equipe_id' : 'cliente_id');
  const quem = (u) => (u.tipo === 'equipe' ? quemEquipe(u) : 'cliente');
  const objeto = (u) => (u.tipo === 'equipe' ? u.nome : 'Cliente ' + u.id);

  // ---------- Entrar e sair ----------
  function acharConta(login) {
    const bruto = String(login ?? '').trim();
    const e = q('SELECT * FROM equipe WHERE login = ? AND ativo = 1').get(normalizarLogin(bruto));
    if (e) return { tipo: 'equipe', conta: e, hash: e.pin_hash };
    let c = null;
    if (bruto.includes('@')) c = q('SELECT * FROM clientes WHERE email = ? AND ativo = 1').get(bruto.toLowerCase());
    else if (soDigitos(bruto).length >= 10) c = q('SELECT * FROM clientes WHERE telefone = ? AND ativo = 1').get(soDigitos(bruto));
    return c ? { tipo: 'cliente', conta: c, hash: c.senha_hash } : null;
  }
  function novaSessao(tipo, id, ua) {
    const token = crypto.randomBytes(32).toString('base64url');
    const ms = tipo === 'equipe' ? HORAS_EQUIPE * 3600e3 : DIAS_CLIENTE * 86400e3;
    // O banco guarda só o resumo do token: uma cópia do banco não serve para entrar.
    q('INSERT INTO sessoes (token, tipo, equipe_id, cliente_id, criada_em, expira_em, aparelho, ultimo_uso) VALUES (?,?,?,?,?,?,?,?)')
      .run(resumo(token), tipo, tipo === 'equipe' ? id : null, tipo === 'cliente' ? id : null, agora(), new Date(Date.now() + ms).toISOString(), nomeAparelho(ua), agora());
    const usuario = usuarioDaSessao(token);
    return { token, segundos: ms / 1000, usuario, destino: destinoDe(usuario) };
  }
  function conferirLimite(login, ip) {
    const desde = new Date(Date.now() - JANELA_MIN * 60000).toISOString();
    const doLogin = q('SELECT COUNT(*) AS n FROM acesso_falhas WHERE ip = ? AND login = ? AND quando > ?').get(ip, login, desde).n;
    const doIp = q('SELECT COUNT(*) AS n FROM acesso_falhas WHERE ip = ? AND quando > ?').get(ip, desde).n;
    if (doLogin >= MAX_POR_LOGIN || doIp >= MAX_POR_IP) throw new Falha(429, `Muitas tentativas neste aparelho. Aguarde ${JANELA_MIN} minutos ou peça à gestão uma nova senha.`);
  }
  function entrar({ login, senha } = {}, { ip = '', ua = '' } = {}) {
    const chave = (normalizarLogin(login) || '?').slice(0, 80);
    conferirLimite(chave, ip);
    const achada = acharConta(login);
    // Confere um hash mesmo sem conta, para o tempo de resposta não revelar quem existe.
    const certo = confereHash(String(senha ?? '').slice(0, 72), achada ? achada.hash : HASH_FALSO);
    if (!achada || !certo) {
      q('INSERT INTO acesso_falhas (login, ip, quando) VALUES (?,?,?)').run(chave, ip, agora());
      if (achada?.tipo === 'equipe') auditar('sistema', 'login_recusado', achada.conta.nome, nomeAparelho(ua));
      throw new Falha(401, 'Usuário ou senha não conferem.');
    }
    q('DELETE FROM acesso_falhas WHERE (login = ? AND ip = ?) OR quando < ?').run(chave, ip, new Date(Date.now() - 86400e3).toISOString());
    const s = novaSessao(achada.tipo, achada.conta.id, ua);
    if (achada.tipo === 'equipe') auditar(quemEquipe(achada.conta), 'login', achada.conta.nome, nomeAparelho(ua));
    return s;
  }
  const destinoDe = (u) => (u.trocar_senha ? '/conta?trocar=1' : u.tipo === 'cliente' ? '/conta' : '/' + u.papel);

  function usuarioDaSessao(token) {
    if (!token) return null;
    const s = q('SELECT * FROM sessoes WHERE token = ? AND revogada = 0 AND expira_em > ? AND (equipe_id IS NOT NULL OR cliente_id IS NOT NULL)').get(resumo(token), agora());
    if (!s) return null;
    if (!s.ultimo_uso || Date.now() - Date.parse(s.ultimo_uso) > 60000) q('UPDATE sessoes SET ultimo_uso = ? WHERE token = ?').run(agora(), s.token);
    if (s.equipe_id) {
      const u = q('SELECT id, nome, login, papel, trocar_senha FROM equipe WHERE id = ? AND ativo = 1').get(s.equipe_id);
      if (!u) return null;
      const perfis = perfisDe(u.id);
      return { tipo: 'equipe', ...u, trocar_senha: !!u.trocar_senha, perfis, areas: areasDe(perfis), sessao: s.token };
    }
    const c = q('SELECT id, nome, telefone, email, trocar_senha FROM clientes WHERE id = ? AND ativo = 1').get(s.cliente_id);
    return c ? { tipo: 'cliente', papel: 'cliente', ...c, trocar_senha: !!c.trocar_senha, perfis: ['cliente'], areas: [], sessao: s.token } : null;
  }
  function exigirConta(token) {
    const u = usuarioDaSessao(token);
    if (!u) throw new Falha(401, 'Entre com seu usuário e senha para continuar.');
    return u;
  }
  // Devolve a pessoa atuando na área pedida: é esse papel que vale nas regras e no histórico.
  function exigirArea(token, area) {
    const u = exigirConta(token);
    if (!u.areas.includes(area)) throw new Falha(403, `Seu acesso não inclui a área ${NOME_PAPEL[area]}. Fale com a gestão.`);
    if (u.trocar_senha) throw new Falha(403, 'Crie uma nova senha em Minha conta para continuar.');
    return { id: u.id, nome: u.nome, papel: area };
  }
  function sair(token) { if (token) q('UPDATE sessoes SET revogada = 1 WHERE token = ?').run(resumo(token)); }

  // ---------- Cadastro do cliente ----------
  function validarCliente(d) {
    const nome = String(d.nome ?? '').trim();
    if (nome.length < 2 || nome.length > 60) throw new Falha(400, 'Informe seu nome.');
    const telefone = soDigitos(d.telefone);
    if (telefone.length < 10 || telefone.length > 13) throw new Falha(400, 'Informe um telefone com DDD.');
    const email = String(d.email ?? '').trim().toLowerCase() || null;
    if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120)) throw new Falha(400, 'Confira o e-mail.');
    return { nome, telefone, email };
  }
  function contatoLivre(d, exceto = 0) {
    if (q('SELECT 1 FROM clientes WHERE telefone = ? AND id <> ?').get(d.telefone, exceto) || (d.email && q('SELECT 1 FROM clientes WHERE email = ? AND id <> ?').get(d.email, exceto))) {
      throw new Falha(409, 'Já existe uma conta com este telefone ou e-mail. Entre com a sua senha.');
    }
  }
  function cadastrarCliente(dados, { ua = '' } = {}) {
    const d = validarCliente(dados);
    const senha = validarSenha(dados.senha);
    if (!senha) throw new Falha(400, 'A senha precisa ter 8 caracteres ou mais.');
    const hash = hashPin(senha);
    return tx(() => {
      contatoLivre(d);
      const id = Number(q('INSERT INTO clientes (nome, telefone, email, senha_hash, criado_em) VALUES (?,?,?,?,?)').run(d.nome, d.telefone, d.email, hash, agora()).lastInsertRowid);
      auditar('cliente', 'cliente_cadastrado', 'Cliente ' + id);
      return novaSessao('cliente', id, ua);
    });
  }

  // ---------- Minha conta (todos os perfis) ----------
  const contaPublica = (u) => ({ tipo: u.tipo, nome: u.nome, login: u.login, papel: u.papel, papelNome: NOME_PAPEL[u.papel] || 'Cliente', areas: u.areas.map((a) => ({ id: a, nome: NOME_PAPEL[a] })),
    telefone: u.telefone, email: u.email, trocarSenha: u.trocar_senha, aceitaPin: u.tipo === 'equipe' && !u.perfis.includes('gestor') });
  function minhaConta(u) {
    const conta = { ...contaPublica(u), sessoes: q(`SELECT token, aparelho, criada_em, ultimo_uso FROM sessoes WHERE ${coluna(u)} = ? AND revogada = 0 AND expira_em > ? ORDER BY ultimo_uso DESC`).all(u.id, agora())
      .map((s) => ({ aparelho: s.aparelho || 'Aparelho', criada_em: s.criada_em, ultimo_uso: s.ultimo_uso, esta: s.token === u.sessao })) };
    if (u.tipo === 'equipe') return conta;
    return {
      ...conta,
      pedidos: q('SELECT * FROM pedidos WHERE cliente_id = ? ORDER BY id DESC LIMIT 30').all(u.id).map((p) => ({
        numero: num(p.id), criado_em: p.criado_em, total: p.total, local: p.canal === 'retirada' ? 'Retirada' : nomeMesa(p.mesa_id),
        situacao: p.status === 'cancelado' ? 'Cancelado' : p.status === 'pago' ? 'Pago' : 'Falta pagar', link: p.canal === 'retirada' ? '/retirada/' + p.codigo : null,
        itens: q('SELECT nome, qtd FROM itens WHERE pedido_id = ? ORDER BY id').all(p.id),
      })),
      reservas: q('SELECT codigo FROM reservas WHERE cliente_id = ? ORDER BY inicio DESC LIMIT 20').all(u.id).map((r) => api.verReserva(r.codigo)),
    };
  }
  const senhaAtual = (u) => (u.tipo === 'equipe' ? q('SELECT pin_hash AS h FROM equipe WHERE id = ?') : q('SELECT senha_hash AS h FROM clientes WHERE id = ?')).get(u.id).h;
  const outrasSessoes = (u) => Number(q(`UPDATE sessoes SET revogada = 1 WHERE ${coluna(u)} = ? AND token <> ? AND revogada = 0`).run(u.id, u.sessao).changes);
  function trocarSenha(u, { atual, nova }) {
    if (!confereHash(String(atual ?? '').slice(0, 72), senhaAtual(u))) throw new Falha(400, 'A senha atual não confere.');
    const { aceitaPin } = contaPublica(u);
    const s = validarSenha(nova, { aceitaPin });
    if (!s) throw new Falha(400, aceitaPin ? 'Use um PIN de 4 a 8 números ou uma senha de 8 caracteres ou mais.' : 'A nova senha precisa ter 8 caracteres ou mais.');
    if (s === String(atual)) throw new Falha(400, 'Escolha uma senha diferente da atual.');
    const hash = hashPin(s);
    return tx(() => {
      if (u.tipo === 'equipe') q('UPDATE equipe SET pin_hash = ?, trocar_senha = 0 WHERE id = ?').run(hash, u.id);
      else q('UPDATE clientes SET senha_hash = ?, trocar_senha = 0 WHERE id = ?').run(hash, u.id);
      const encerradas = outrasSessoes(u);
      auditar(quem(u), 'senha_trocada', objeto(u), { outrasSessoesEncerradas: encerradas });
      return { ok: true, encerradas, destino: destinoDe({ ...u, trocar_senha: false }) };
    });
  }
  const encerrarOutras = (u) => tx(() => { const encerradas = outrasSessoes(u); auditar(quem(u), 'outras_sessoes_encerradas', objeto(u), { quantidade: encerradas }); return { ok: true, encerradas }; });
  function soCliente(u) { if (u.tipo !== 'cliente') throw new Falha(403, 'Os dados da equipe são alterados pela gestão.'); }
  function editarConta(u, dados) {
    soCliente(u);
    const d = validarCliente(dados);
    return tx(() => { contatoLivre(d, u.id); q('UPDATE clientes SET nome = ?, telefone = ?, email = ? WHERE id = ?').run(d.nome, d.telefone, d.email, u.id); return { ok: true }; });
  }
  // Apaga nome e contatos da conta. As vendas ficam no financeiro, sem ligação com a conta.
  function excluirConta(u, { senha }) {
    soCliente(u);
    if (!confereHash(String(senha ?? '').slice(0, 72), senhaAtual(u))) throw new Falha(400, 'A senha não confere.');
    const hash = hashPin(crypto.randomBytes(16).toString('hex'));
    return tx(() => {
      q("UPDATE clientes SET nome = 'Conta excluída', telefone = NULL, email = NULL, senha_hash = ?, ativo = 0 WHERE id = ?").run(hash, u.id);
      q('UPDATE pedidos SET cliente_id = NULL WHERE cliente_id = ?').run(u.id);
      q('UPDATE reservas SET cliente_id = NULL WHERE cliente_id = ?').run(u.id);
      q('UPDATE sessoes SET revogada = 1 WHERE cliente_id = ?').run(u.id);
      auditar('cliente', 'cliente_excluido', objeto(u));
      return { ok: true };
    });
  }

  // ---------- Clientes vistos pela gestão ----------
  function listarClientes() {
    return q('SELECT id, nome, telefone, criado_em FROM clientes WHERE ativo = 1 ORDER BY nome LIMIT 500').all().map((c) => ({
      ...c, pedidos: q('SELECT COUNT(*) AS n FROM pedidos WHERE cliente_id = ?').get(c.id).n, reservas: q('SELECT COUNT(*) AS n FROM reservas WHERE cliente_id = ?').get(c.id).n,
    }));
  }
  // Sem serviço de mensagem contratado, a equipe entrega a senha provisória pessoalmente.
  function senhaProvisoria(usuario, id) {
    const c = q('SELECT id FROM clientes WHERE id = ? AND ativo = 1').get(Number(id));
    if (!c) throw new Falha(404, 'Cliente não encontrado.');
    const senha = String(crypto.randomInt(10000000, 100000000));
    const hash = hashPin(senha);
    return tx(() => {
      q('UPDATE clientes SET senha_hash = ?, trocar_senha = 1 WHERE id = ?').run(hash, c.id);
      q('UPDATE sessoes SET revogada = 1 WHERE cliente_id = ?').run(c.id);
      auditar(quemEquipe(usuario), 'cliente_senha_provisoria', 'Cliente ' + c.id);
      return { senha };
    });
  }

  return { entrar, usuarioDaSessao, exigirArea, exigirConta, sair, destinoDe, contaPublica, cadastrarCliente, minhaConta, trocarSenha, encerrarOutras, editarConta, excluirConta, listarClientes, senhaProvisoria, perfisDe };
};
Object.assign(module.exports, { NOME_PAPEL, validarSenha });

},
"/src/modulos/caixa"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Turno, caixa por garçom (fundo, movimentos, contagem física e conferência),
// ajustes de créditos tardios, estornos de teste e relatório do turno.
const crypto = require('node:crypto');

module.exports = function caixa(ctx) {
  const { q, tx, auditar, quemEquipe, agora, nomeMesa, nomeEquipe, num, reais, Falha, pedido, saldo, turnoAberto, resumoPedidoEquipe } = ctx;
  const centavosValidos = (v, max = 10000000) => Number.isInteger(v) && v >= 0 && v <= max;

  // Quem recebe dinheiro e pode ter gaveta: garçons e caixas (a gestão ganha uma quando atende).
  const quemRecebe = () => q("SELECT DISTINCT e.id, e.nome FROM equipe e JOIN equipe_perfis p ON p.equipe_id = e.id WHERE p.papel IN ('garcom','caixa') AND e.ativo = 1 ORDER BY e.nome").all();

  function abrirTurno(usuario, { fundos = {} } = {}) {
    return tx(() => {
      if (turnoAberto()) throw new Falha(409, 'Já existe um turno aberto.');
      const r = q('INSERT INTO turnos (aberto_em, aberto_por) VALUES (?,?)').run(agora(), usuario.id);
      const tid = Number(r.lastInsertRowid);
      for (const g of quemRecebe()) {
        const f = Number(fundos[g.id] ?? 0);
        if (!centavosValidos(f)) throw new Falha(400, 'Fundo inválido.');
        // Só com perfil de caixa, a gaveta nasce com o fundo ou no primeiro recebimento.
        if (!f && !q("SELECT 1 FROM equipe_perfis WHERE equipe_id = ? AND papel = 'garcom'").get(g.id)) continue;
        q('INSERT INTO caixas (turno_id, garcom_id, fundo) VALUES (?,?,?)').run(tid, g.id, f);
      }
      auditar(quemEquipe(usuario), 'turno_aberto', 'turno ' + tid, { fundos });
      return { turnoId: tid };
    });
  }

  function caixaDoGarcom(turnoId, garcomId, criar) {
    let c = q('SELECT * FROM caixas WHERE turno_id = ? AND garcom_id = ?').get(turnoId, garcomId);
    if (!c && criar) {
      q('INSERT INTO caixas (turno_id, garcom_id, fundo) VALUES (?,?,0)').run(turnoId, garcomId);
      c = q('SELECT * FROM caixas WHERE turno_id = ? AND garcom_id = ?').get(turnoId, garcomId);
    }
    return c;
  }
  function garcomAtivo(id) {
    const g = q("SELECT * FROM equipe WHERE id = ? AND EXISTS (SELECT 1 FROM equipe_perfis p WHERE p.equipe_id = equipe.id AND p.papel IN ('garcom','caixa','gestor'))").get(Number(id))
      || q('SELECT * FROM equipe WHERE id = ? AND EXISTS (SELECT 1 FROM caixas c WHERE c.garcom_id = equipe.id)').get(Number(id));
    if (!g) throw new Falha(404, 'Esta pessoa não tem perfil para receber dinheiro.');
    return g;
  }

  function definirFundo(usuario, garcomId, fundo) {
    return tx(() => {
      const t = turnoAberto();
      if (!t) throw new Falha(409, 'Abra o turno antes de informar o fundo.');
      const g = garcomAtivo(garcomId);
      const f = Number(fundo);
      if (!centavosValidos(f)) throw new Falha(400, 'Fundo inválido.');
      const c = caixaDoGarcom(t.id, g.id, true);
      q('UPDATE caixas SET fundo = ?, conferido_por = NULL, conferido_em = NULL WHERE id = ?').run(f, c.id);
      auditar(quemEquipe(usuario), 'fundo_definido', g.nome, { de: c.fundo, para: f, turno: t.id });
      return { ok: true };
    });
  }

  function movimentarCaixa(usuario, { garcomId, tipo, valor, motivo }) {
    return tx(() => {
      const t = turnoAberto();
      if (!t) throw new Falha(409, 'Não há turno aberto.');
      if (!['suprimento', 'sangria'].includes(tipo)) throw new Falha(400, 'Escolha reforço de troco ou retirada.');
      const v = Number(valor);
      if (!centavosValidos(v) || v < 1) throw new Falha(400, 'Valor inválido.');
      const m = String(motivo || '').trim();
      if (m.length < 3) throw new Falha(400, 'Descreva o motivo do movimento.');
      const g = garcomAtivo(garcomId);
      const c = caixaDoGarcom(t.id, g.id, true);
      if (tipo === 'sangria' && v > esperadoDe(c).esperado) throw new Falha(409, `A retirada passa do que deve haver na gaveta (${reais(esperadoDe(c).esperado)}).`);
      q('INSERT INTO caixa_movimentos (caixa_id, tipo, valor, motivo, por, criado_em) VALUES (?,?,?,?,?,?)').run(c.id, tipo, v, m.slice(0, 140), usuario.id, agora());
      q('UPDATE caixas SET conferido_por = NULL, conferido_em = NULL WHERE id = ?').run(c.id);
      auditar(quemEquipe(usuario), 'caixa_' + tipo, g.nome, { valor: v, motivo: m });
      return { ok: true };
    });
  }

  function esperadoDe(c) {
    const din = q("SELECT COALESCE(SUM(valor),0) AS s, COUNT(*) AS n FROM recebimentos WHERE turno_id = ? AND garcom_id = ? AND meio = 'dinheiro' AND em_ajuste = 0").get(c.turno_id, c.garcom_id);
    const mov = q('SELECT tipo, COALESCE(SUM(valor),0) AS s FROM caixa_movimentos WHERE caixa_id = ? GROUP BY tipo').all(c.id);
    const suprimentos = mov.find((m) => m.tipo === 'suprimento')?.s || 0;
    const sangrias = mov.find((m) => m.tipo === 'sangria')?.s || 0;
    return { dinheiro: din.s, recebimentos: din.n, suprimentos, sangrias, esperado: c.fundo + din.s + suprimentos - sangrias };
  }
  function resumoCaixa(c) {
    const e = esperadoDe(c);
    const diferenca = c.contado == null ? null : c.contado - e.esperado;
    return {
      caixa_id: c.id, garcom_id: c.garcom_id, nome: nomeEquipe(c.garcom_id), fundo: c.fundo, ...e,
      contado: c.contado, diferenca, contado_em: c.contado_em, contado_por: nomeEquipe(c.contado_por),
      justificativa: c.justificativa, conferido_por: nomeEquipe(c.conferido_por), conferido_em: c.conferido_em,
      situacao: c.contado == null ? 'a_contar' : c.conferido_em ? 'conferido' : 'a_conferir',
      movimentos: q('SELECT m.*, e.nome AS por_nome FROM caixa_movimentos m JOIN equipe e ON e.id = m.por WHERE caixa_id = ? ORDER BY m.id').all(c.id),
    };
  }
  function meuCaixa(usuario) {
    const t = turnoAberto();
    if (!t) return null;
    const c = caixaDoGarcom(t.id, usuario.id, false);
    if (!c) return { fundo: 0, dinheiro: 0, recebimentos: 0, suprimentos: 0, sangrias: 0, esperado: 0, contado: null, diferenca: null, situacao: 'a_contar', movimentos: [] };
    return resumoCaixa(c);
  }

  // Contagem física: garçom conta o próprio caixa; gestão pode contar qualquer um.
  function contarCaixa(usuario, garcomId, contado) {
    return tx(() => {
      const t = turnoAberto();
      if (!t) throw new Falha(409, 'Não há turno aberto.');
      const alvo = usuario.papel === 'gestor' ? Number(garcomId) : usuario.id;
      const g = garcomAtivo(alvo);
      const v = Number(contado);
      if (!centavosValidos(v)) throw new Falha(400, 'Informe o valor contado.');
      const c = caixaDoGarcom(t.id, g.id, true);
      q('UPDATE caixas SET contado = ?, contado_em = ?, contado_por = ?, conferido_por = NULL, conferido_em = NULL, justificativa = NULL WHERE id = ?').run(v, agora(), usuario.id, c.id);
      const r = resumoCaixa(caixaDoGarcom(t.id, g.id, false));
      auditar(quemEquipe(usuario), 'caixa_contado', g.nome, { contado: v, esperado: r.esperado, diferenca: r.diferenca });
      return r;
    });
  }
  function conferirCaixa(usuario, garcomId, justificativa) {
    return tx(() => {
      const t = turnoAberto();
      if (!t) throw new Falha(409, 'Não há turno aberto.');
      const g = garcomAtivo(garcomId);
      if (usuario.papel !== 'gestor') {
        if (ctx.configNum('caixa_pode_conferir', 0) !== 1) throw new Falha(403, 'A conferência é feita pela gestão, que pode autorizar o perfil Caixa em Políticas.');
        if (g.id === usuario.id) throw new Falha(403, 'Ninguém confere a própria gaveta. Peça à gestão.');
      }
      const c = caixaDoGarcom(t.id, g.id, false);
      if (!c || c.contado == null) throw new Falha(409, `O caixa de ${g.nome} ainda não foi contado.`);
      const r = resumoCaixa(c);
      const j = String(justificativa || '').trim();
      if (r.diferenca !== 0 && j.length < 5) throw new Falha(400, `Há diferença de ${reais(Math.abs(r.diferenca))} ${r.diferenca < 0 ? 'a menos' : 'a mais'}. Escreva a justificativa.`);
      q('UPDATE caixas SET justificativa = ?, conferido_por = ?, conferido_em = ? WHERE id = ?').run(j || null, usuario.id, agora(), c.id);
      auditar(quemEquipe(usuario), 'caixa_conferido', g.nome, { esperado: r.esperado, contado: r.contado, diferenca: r.diferenca, justificativa: j });
      return { ok: true };
    });
  }

  // ---------- Ajustes (créditos tardios ou excedentes) ----------
  const TEXTO_MOTIVO = {
    pix_tardio_cancelado: 'Pagamento confirmado depois que o pedido foi cancelado',
    pix_tardio_turno_fechado: 'Pagamento confirmado depois do fechamento do turno do pedido',
    excedente: 'Pedido recebeu mais que o total',
  };
  function descreverAjuste(a) {
    const r = a.recebimento_id ? q('SELECT referencia, meio, criado_em, turno_id FROM recebimentos WHERE id = ?').get(a.recebimento_id) : null;
    const p = pedido(a.pedido_id);
    return {
      id: a.id, pedido_id: a.pedido_id, numero: num(a.pedido_id), mesa: nomeMesa(p.mesa_id), pedido_status: p.status, turno_pedido: p.turno_id,
      motivo: a.motivo, texto: TEXTO_MOTIVO[a.motivo], valor: a.valor, status: a.status, tratamento: a.tratamento, justificativa: a.justificativa,
      criado_em: a.criado_em, resolvido_em: a.resolvido_em, resolvido_por: nomeEquipe(a.resolvido_por),
      referencia: r?.referencia || null, turno_recebimento: r?.turno_id || a.turno_id,
      estorno: q('SELECT referencia, valor, criado_em FROM estornos WHERE ajuste_id = ?').get(a.id) || null,
    };
  }
  function ajustesPendentes() {
    return q("SELECT * FROM ajustes WHERE status = 'pendente' ORDER BY id").all().map(descreverAjuste);
  }
  function resolverAjuste(usuario, id, { tratamento, justificativa }) {
    return tx(() => {
      const a = q('SELECT * FROM ajustes WHERE id = ?').get(Number(id));
      if (!a) throw new Falha(404, 'Ajuste não encontrado.');
      if (a.status === 'resolvido') return { ok: true, repetido: true };
      if (!['estornar', 'manter'].includes(tratamento)) throw new Falha(400, 'Escolha devolver ao cliente ou manter o crédito.');
      const j = String(justificativa || '').trim();
      if (j.length < 5) throw new Falha(400, 'Escreva a justificativa do tratamento.');
      if (tratamento === 'estornar') {
        const t = turnoAberto();
        q('INSERT INTO estornos (recebimento_id, ajuste_id, turno_id, valor, referencia, motivo, por, criado_em) VALUES (?,?,?,?,?,?,?,?)')
          .run(a.recebimento_id, a.id, t ? t.id : a.turno_id, a.valor, 'ESTORNO-TESTE-' + crypto.randomBytes(5).toString('hex').toUpperCase(), j, usuario.id, agora());
      }
      q("UPDATE ajustes SET status = 'resolvido', tratamento = ?, justificativa = ?, resolvido_por = ?, resolvido_em = ? WHERE id = ?").run(tratamento, j, usuario.id, agora(), a.id);
      auditar(quemEquipe(usuario), 'ajuste_' + tratamento, num(a.pedido_id), { ajuste: a.id, valor: a.valor, justificativa: j });
      return { ok: true };
    });
  }

  // ---------- Relatório ----------
  function relatorioAoVivo(t) {
    const lanc = q(`SELECT r.*, e.nome AS garcom, p.mesa_id, p.origem FROM recebimentos r
      JOIN pedidos p ON p.id = r.pedido_id LEFT JOIN equipe e ON e.id = r.garcom_id WHERE r.turno_id = ? ORDER BY r.id`).all(t.id)
      .map((r) => ({ id: r.id, meio: r.meio, valor: r.valor, entregue: r.entregue, troco: r.troco, referencia: r.referencia, criado_em: r.criado_em,
        garcom: r.garcom || null, pedido_id: r.pedido_id, numero: num(r.pedido_id), mesa: nomeMesa(r.mesa_id), origem: r.origem, em_ajuste: !!r.em_ajuste }));
    const venda = lanc.filter((l) => !l.em_ajuste);
    const soma = (f) => venda.filter(f).reduce((a, r) => a + r.valor, 0);
    const caixas = q('SELECT * FROM caixas WHERE turno_id = ?').all(t.id).map(resumoCaixa).sort((a, b) => a.nome.localeCompare(b.nome));
    const pedidos = q('SELECT * FROM pedidos WHERE turno_id = ?').all(t.id);
    const pagos = pedidos.filter((p) => p.status === 'pago');
    const ajustes = q('SELECT a.* FROM ajustes a JOIN pedidos p ON p.id = a.pedido_id WHERE a.turno_id = ? OR p.turno_id = ? ORDER BY a.id').all(t.id, t.id).map(descreverAjuste);
    const aguardando = pedidos.filter((p) => p.status === 'aguardando_pagamento').map((p) => ({ numero: num(p.id), pedido_id: p.id, mesa: nomeMesa(p.mesa_id), saldo: saldo(p).saldo }));
    const estornos = q('SELECT s.*, e.nome AS por_nome FROM estornos s JOIN equipe e ON e.id = s.por WHERE s.turno_id = ? ORDER BY s.id').all(t.id);
    const emAjuste = lanc.filter((l) => l.em_ajuste).reduce((a, r) => a + r.valor, 0);
    return {
      turno: { id: t.id, aberto_em: t.aberto_em, aberto_por: nomeEquipe(t.aberto_por), fechado_em: t.fechado_em, fechado_por: nomeEquipe(t.fechado_por) },
      vendas: pagos.length, vendido: pagos.reduce((a, p) => a + p.total, 0),
      bruto: soma(() => true), pix: soma((r) => r.meio === 'pix'), dinheiro: soma((r) => r.meio === 'dinheiro'), cartao: soma((r) => r.meio === 'cartao'),
      emAjuste, estornado: estornos.reduce((a, s) => a + s.valor, 0),
      fundos: caixas.reduce((a, c) => a + c.fundo, 0),
      caixas, lancamentos: lanc, ajustes, estornos, aguardando,
      divergencias: ajustes.filter((a) => a.status === 'pendente'),
    };
  }
  function relatorio(turnoId) {
    const t = q('SELECT * FROM turnos WHERE id = ?').get(Number(turnoId));
    if (!t) throw new Falha(404, 'Turno não encontrado.');
    if (!t.fechado_em || !t.resumo) return relatorioAoVivo(t);
    // Turno fechado: a fotografia do fechamento não muda; ajustes posteriores aparecem à parte.
    const foto = JSON.parse(t.resumo);
    foto.ajustesPosteriores = q('SELECT a.* FROM ajustes a JOIN pedidos p ON p.id = a.pedido_id WHERE p.turno_id = ? AND a.criado_em > ? ORDER BY a.id').all(t.id, t.fechado_em).map(descreverAjuste);
    foto.fotografia = true;
    return foto;
  }
  function pendenciasDeFechamento(t) {
    const motivos = [];
    for (const c of q('SELECT * FROM caixas WHERE turno_id = ?').all(t.id).map(resumoCaixa)) {
      const usado = c.fundo > 0 || c.dinheiro > 0 || c.movimentos.length > 0;
      if (!usado) continue;
      if (c.situacao === 'a_contar') motivos.push(`Caixa de ${c.nome} ainda não foi contado.`);
      else if (c.situacao === 'a_conferir') motivos.push(`Caixa de ${c.nome} foi contado e aguarda conferência da gestão.`);
    }
    return motivos;
  }
  function fecharTurno(usuario) {
    return tx(() => {
      const t = turnoAberto();
      if (!t) throw new Falha(409, 'Não há turno aberto.');
      const pend = pendenciasDeFechamento(t);
      if (pend.length) throw new Falha(409, 'Antes de fechar: ' + pend.join(' '));
      q("UPDATE tentativas SET status = 'expirada' WHERE status = 'pendente' AND pedido_id IN (SELECT id FROM pedidos WHERE turno_id = ?)").run(t.id);
      const fechadoEm = agora();
      q('UPDATE turnos SET fechado_em = ?, fechado_por = ? WHERE id = ?').run(fechadoEm, usuario.id, t.id);
      const rel = relatorioAoVivo(q('SELECT * FROM turnos WHERE id = ?').get(t.id));
      q('UPDATE turnos SET resumo = ? WHERE id = ?').run(JSON.stringify(rel), t.id);
      auditar(quemEquipe(usuario), 'turno_fechado', 'turno ' + t.id, { bruto: rel.bruto });
      return { ok: true, relatorio: rel };
    });
  }
  function detalheLancamento(id) {
    const r = q('SELECT r.*, e.nome AS garcom FROM recebimentos r LEFT JOIN equipe e ON e.id = r.garcom_id WHERE r.id = ?').get(Number(id));
    if (!r) throw new Falha(404, 'Lançamento não encontrado.');
    const p = pedido(r.pedido_id);
    const ajuste = q('SELECT * FROM ajustes WHERE recebimento_id = ?').get(r.id);
    return {
      lancamento: { ...r, garcom: r.garcom || null, numero: num(r.pedido_id), em_ajuste: !!r.em_ajuste },
      ajuste: ajuste ? descreverAjuste(ajuste) : null,
      pedido: { ...resumoPedidoEquipe(p), mesa: nomeMesa(p.mesa_id), ocupacao_id: p.ocupacao_id, origem: p.origem, garcom: nomeEquipe(p.garcom_id), turno_id: p.turno_id },
    };
  }

  return { quemRecebe, abrirTurno, definirFundo, movimentarCaixa, contarCaixa, conferirCaixa, meuCaixa, ajustesPendentes, resolverAjuste, relatorio, fecharTurno, detalheLancamento, caixaDoGarcom };
};

},
"/src/modulos/estabelecimento"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Cadastro de mesas e da equipe. Nada é apagado: mesas e pessoas são desativadas para preservar o histórico.
const crypto = require('node:crypto');
const { hashPin, normalizarLogin, loginLivre } = require('../db');
const { NOME_PAPEL: PAPEIS, validarSenha } = require('./acesso');

module.exports = function estabelecimento(ctx) {
  const { q, tx, auditar, quemEquipe, agora, Falha, ocupacaoAberta, api } = ctx;

  // ---------- Mesas ----------
  function listarMesas(base) {
    return q('SELECT * FROM mesas ORDER BY ativa DESC, evento_id IS NOT NULL, CAST(identificador AS INTEGER), identificador').all().map((m) => ({
      id: m.id, identificador: m.identificador, nome: 'Mesa ' + m.identificador, ambiente: m.ambiente, lugares: m.lugares, ativa: !!m.ativa, pode_unir: !!m.pode_unir,
      evento_id: m.evento_id, link: base + '/m/' + m.token, caminho: '/m/' + m.token, ocupada: !!ocupacaoAberta(m.id),
    }));
  }
  function validarMesa(d, parcial) {
    const out = {};
    if (!parcial || d.identificador !== undefined) {
      const i = String(d.identificador ?? '').trim();
      if (!/^[\p{L}\p{N} .-]{1,20}$/u.test(i)) throw new Falha(400, 'Identificador da mesa: use de 1 a 20 letras ou números (ex.: 09, Varanda 2).');
      out.identificador = /^\d$/.test(i) ? '0' + i : i;
    }
    if (!parcial || d.lugares !== undefined) {
      const l = Number(d.lugares);
      if (!Number.isInteger(l) || l < 1 || l > 40) throw new Falha(400, 'Capacidade deve ser de 1 a 40 lugares.');
      out.lugares = l;
    }
    if (d.ambiente !== undefined) {
      const a = String(d.ambiente ?? '').trim();
      if (a.length < 2 || a.length > 30) throw new Falha(400, 'Ambiente: use de 2 a 30 letras (ex.: Salão, Varanda).');
      out.ambiente = a;
    }
    if (d.pode_unir !== undefined) out.pode_unir = d.pode_unir ? 1 : 0;
    if (d.ativa !== undefined) out.ativa = d.ativa ? 1 : 0;
    return out;
  }
  function identificadorLivre(ident, exceto = 0) {
    if (q('SELECT id FROM mesas WHERE identificador = ? AND id <> ?').get(ident, exceto)) throw new Falha(409, `Já existe a Mesa ${ident}. Use outro identificador.`);
  }
  function criarMesa(usuario, dados, eventoId = null) {
    const d = validarMesa(dados, false);
    return tx(() => {
      identificadorLivre(d.identificador);
      const r = q('INSERT INTO mesas (token, lugares, identificador, ativa, pode_unir, evento_id, criada_em, ambiente) VALUES (?,?,?,?,?,?,?,?)')
        .run(crypto.randomBytes(9).toString('base64url'), d.lugares, d.identificador, d.ativa ?? 1, d.pode_unir ?? 1, eventoId, agora(), d.ambiente ?? (eventoId ? 'Evento' : 'Salão'));
      auditar(quemEquipe(usuario), 'mesa_criada', 'Mesa ' + d.identificador, { ...d, evento: eventoId });
      return { id: Number(r.lastInsertRowid) };
    });
  }
  function editarMesa(usuario, id, dados) {
    const d = validarMesa(dados, true);
    return tx(() => {
      const m = q('SELECT * FROM mesas WHERE id = ?').get(Number(id));
      if (!m) throw new Falha(404, 'Mesa não encontrada.');
      if (d.identificador) identificadorLivre(d.identificador, m.id);
      if (d.ativa === 0 && ocupacaoAberta(m.id)) throw new Falha(409, `A Mesa ${m.identificador} está ocupada. Libere a mesa antes de desativar.`);
      const campos = Object.keys(d);
      if (campos.length) q(`UPDATE mesas SET ${campos.map((c) => c + ' = ?').join(', ')} WHERE id = ?`).run(...campos.map((c) => d[c]), m.id);
      auditar(quemEquipe(usuario), 'mesa_alterada', 'Mesa ' + m.identificador, { antes: Object.fromEntries(campos.map((c) => [c, m[c]])), depois: d });
      return { ok: true };
    });
  }
  function novoLinkMesa(usuario, id) {
    return tx(() => {
      const m = q('SELECT * FROM mesas WHERE id = ?').get(Number(id));
      if (!m) throw new Falha(404, 'Mesa não encontrada.');
      q('UPDATE mesas SET token = ? WHERE id = ?').run(crypto.randomBytes(9).toString('base64url'), m.id);
      auditar(quemEquipe(usuario), 'mesa_novo_link', 'Mesa ' + m.identificador, 'link anterior invalidado');
      return { ok: true };
    });
  }

  // ---------- Equipe ----------
  function listarEquipe() {
    return q('SELECT id, nome, login, papel, trocar_senha, ativo, criado_em FROM equipe ORDER BY ativo DESC, papel, nome').all().map((e) => ({
      ...e, ativo: !!e.ativo, trocar_senha: !!e.trocar_senha, papel_nome: PAPEIS[e.papel], perfis: api.perfisDe(e.id),
      sessoes: q("SELECT COUNT(*) AS n FROM sessoes WHERE equipe_id = ? AND revogada = 0 AND expira_em > ?").get(e.id, agora()).n,
    }));
  }
  function validarPessoa(d, parcial) {
    const out = {};
    if (!parcial || d.nome !== undefined) {
      const n = String(d.nome ?? '').trim();
      if (n.length < 2 || n.length > 40) throw new Falha(400, 'Nome deve ter de 2 a 40 caracteres.');
      out.nome = n;
    }
    if (!parcial || d.perfis !== undefined || d.papel !== undefined) {
      const lista = [...new Set(Array.isArray(d.perfis) ? d.perfis : [d.papel])];
      if (!lista.length || lista.some((p) => !Object.hasOwn(PAPEIS, p))) throw new Falha(400, 'Escolha pelo menos um perfil: gestão, caixa, garçom ou cozinha.');
      out.perfis = Object.keys(PAPEIS).filter((p) => lista.includes(p));
      // O perfil principal decide a tela que abre depois do login.
      out.papel = out.perfis.includes(d.papel) ? d.papel : out.perfis[0];
    }
    if (d.login !== undefined && String(d.login).trim() !== '') {
      const l = normalizarLogin(d.login);
      if (l.length < 2 || l.length > 30 || !/[a-z]/.test(l)) throw new Falha(400, 'Usuário: de 2 a 30 letras, números, ponto ou hífen.');
      out.login = l;
    }
    if (d.trocar_senha !== undefined) out.trocar_senha = d.trocar_senha ? 1 : 0;
    if (d.ativo !== undefined) out.ativo = d.ativo ? 1 : 0;
    return out;
  }
  function nomeLivre(nome, exceto = 0) {
    if (q('SELECT id FROM equipe WHERE lower(nome) = lower(?) AND id <> ?').get(nome, exceto)) throw new Falha(409, `Já existe alguém chamado ${nome}. Use um nome diferente (ex.: com sobrenome).`);
  }
  function hashDaSenha(senha, perfis) {
    const aceitaPin = !perfis.includes('gestor');
    const s = validarSenha(senha, { aceitaPin });
    if (!s) throw new Falha(400, aceitaPin ? 'Use um PIN de 4 a 8 números ou uma senha de 8 caracteres ou mais.' : 'A gestão precisa de uma senha de 8 caracteres ou mais.');
    return hashPin(s);
  }
  const loginOcupado = (l, exceto = 0) => !!q('SELECT 1 FROM equipe WHERE login = ? AND id <> ?').get(l, exceto);
  function gravarPerfis(id, perfis) {
    q('DELETE FROM equipe_perfis WHERE equipe_id = ?').run(id);
    for (const p of perfis) q('INSERT INTO equipe_perfis (equipe_id, papel) VALUES (?,?)').run(id, p);
  }
  const revogarDe = (id) => q('UPDATE sessoes SET revogada = 1 WHERE equipe_id = ? AND revogada = 0').run(id).changes;

  function criarPessoa(usuario, dados) {
    const d = validarPessoa(dados, false);
    const hash = hashDaSenha(dados.senha ?? dados.pin, d.perfis);
    return tx(() => {
      nomeLivre(d.nome);
      if (d.login && loginOcupado(d.login)) throw new Falha(409, `O usuário ${d.login} já existe.`);
      const login = d.login || loginLivre(d.nome, loginOcupado);
      const r = q('INSERT INTO equipe (nome, login, papel, pin_hash, trocar_senha, ativo, criado_em) VALUES (?,?,?,?,?,1,?)').run(d.nome, login, d.papel, hash, d.trocar_senha ?? 0, agora());
      const id = Number(r.lastInsertRowid);
      gravarPerfis(id, d.perfis);
      // Garçom contratado com turno aberto já ganha um caixa com fundo zero.
      const t = q('SELECT id FROM turnos WHERE fechado_em IS NULL').get();
      if (t && d.perfis.includes('garcom')) q('INSERT OR IGNORE INTO caixas (turno_id, garcom_id, fundo) VALUES (?,?,0)').run(t.id, id);
      auditar(quemEquipe(usuario), 'pessoa_criada', d.nome, { login, perfis: d.perfis });
      return { id, login };
    });
  }
  function editarPessoa(usuario, id, dados) {
    const d = validarPessoa(dados, true);
    return tx(() => {
      const e = q('SELECT * FROM equipe WHERE id = ?').get(Number(id));
      if (!e) throw new Falha(404, 'Pessoa não encontrada.');
      const antes = api.perfisDe(e.id);
      const perfis = d.perfis; delete d.perfis;
      const deixaGestao = d.ativo === 0 || (perfis && !perfis.includes('gestor'));
      if (e.id === usuario.id && deixaGestao) throw new Falha(409, 'Você não pode desativar ou tirar a gestão do seu próprio acesso.');
      if (d.nome) nomeLivre(d.nome, e.id);
      if (d.login && loginOcupado(d.login, e.id)) throw new Falha(409, `O usuário ${d.login} já existe.`);
      const outrasGestoras = q("SELECT COUNT(*) AS n FROM equipe e JOIN equipe_perfis p ON p.equipe_id = e.id WHERE p.papel = 'gestor' AND e.ativo = 1 AND e.id <> ?").get(e.id).n;
      if (antes.includes('gestor') && deixaGestao && !outrasGestoras) throw new Falha(409, 'É preciso manter pelo menos uma pessoa ativa na gestão.');
      const senha = dados.senha ?? dados.pin;
      if (senha !== undefined && senha !== null && senha !== '') d.pin_hash = hashDaSenha(senha, perfis || antes);
      else if (perfis?.includes('gestor') && !antes.includes('gestor')) throw new Falha(400, 'Para dar acesso à gestão, defina também uma senha nova de 8 caracteres ou mais.');
      const mudouPerfis = !!perfis && perfis.slice().sort().join() !== antes.slice().sort().join();
      if (mudouPerfis) gravarPerfis(e.id, perfis);
      const campos = Object.keys(d);
      if (campos.length) q(`UPDATE equipe SET ${campos.map((c) => c + ' = ?').join(', ')} WHERE id = ?`).run(...campos.map((c) => d[c]), e.id);
      let revogadas = 0;
      if (d.ativo === 0 || ((mudouPerfis || d.pin_hash) && e.id !== usuario.id)) revogadas = revogarDe(e.id);
      const visivel = { ...d, ...(mudouPerfis ? { perfis } : {}) }; if (visivel.pin_hash) { delete visivel.pin_hash; visivel.senha = 'alterada'; }
      auditar(quemEquipe(usuario), 'pessoa_alterada', e.nome, { mudancas: visivel, sessoesRevogadas: revogadas });
      return { ok: true, sessoesRevogadas: revogadas };
    });
  }
  function revogarSessoes(usuario, id) {
    return tx(() => {
      const e = q('SELECT * FROM equipe WHERE id = ?').get(Number(id));
      if (!e) throw new Falha(404, 'Pessoa não encontrada.');
      const n = revogarDe(e.id);
      auditar(quemEquipe(usuario), 'sessoes_revogadas', e.nome, { quantidade: n });
      return { ok: true, revogadas: n };
    });
  }

  function auditoriaRecente(limite = 80) {
    return q('SELECT * FROM auditoria ORDER BY id DESC LIMIT ?').all(limite);
  }

  return { listarMesas, criarMesa, editarMesa, novoLinkMesa, listarEquipe, criarPessoa, editarPessoa, revogarSessoes, auditoriaRecente };
};

},
"/src/modulos/estoque"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Insumos, ficha técnica, movimentos de estoque, fornecedores e compras.
// Cada movimento físico guarda a origem (compra, pedido/item ou ajuste) e cada compra gera a conta a pagar.

module.exports = function estoque(ctx) {
  const { q, tx, auditar, quemEquipe, agora, Falha, num, ganchos, api } = ctx;
  const UNIDADES = { un: 'unidade', g: 'grama', ml: 'mililitro' };

  const ficha = (produtoId) => q(`SELECT f.insumo_id, f.quantidade, i.nome, i.unidade, i.estoque, i.custo_medio, i.ativo
    FROM ficha_tecnica f JOIN insumos i ON i.id = f.insumo_id WHERE f.produto_id = ? ORDER BY i.nome`).all(Number(produtoId));
  // Quantas unidades do produto o estoque de insumos permite vender (undefined = sem ficha).
  function estoqueVirtual(produtoId) {
    const f = ficha(produtoId);
    if (!f.length) return undefined;
    return Math.min(...f.map((x) => (x.ativo ? Math.floor(Math.max(0, x.estoque) / x.quantidade) : 0)));
  }
  const custoProduto = (produtoId) => Math.round(ficha(produtoId).reduce((a, x) => a + x.quantidade * x.custo_medio, 0));

  // Chamado na montagem da venda: soma o consumo de todos os itens do pedido por insumo.
  function conferirInsumos(venda) {
    const nec = new Map();
    for (const { p, n } of venda) {
      for (const f of ficha(p.id)) {
        const e = nec.get(f.insumo_id) || { ...f, total: 0, produtos: new Set() };
        e.total += f.quantidade * n;
        e.produtos.add(p.nome);
        nec.set(f.insumo_id, e);
      }
    }
    for (const e of nec.values()) {
      if (e.ativo && e.estoque >= e.total) continue;
      const prod = [...e.produtos].join(', ');
      throw new Falha(409, !e.ativo || e.estoque < e.quantidade ? `${prod} esgotou. Remova do pedido.` : `Não há ${e.nome} suficiente para ${prod}. Ajuste a quantidade.`);
    }
  }

  function movimentar(insumoId, tipo, qtd, extra = {}) {
    const i = q('SELECT * FROM insumos WHERE id = ?').get(insumoId);
    const saldo = i.estoque + qtd;
    let custo = i.custo_medio;
    if (tipo === 'compra' && qtd > 0) {
      const base = Math.max(0, i.estoque);
      custo = (base * i.custo_medio + extra.custo_total) / (base + qtd);
    }
    q('UPDATE insumos SET estoque = ?, custo_medio = ? WHERE id = ?').run(saldo, custo, i.id);
    q(`INSERT INTO estoque_movimentos (insumo_id, tipo, quantidade, saldo_apos, custo_unit, compra_id, pedido_id, item_id, motivo, quando, por)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(i.id, tipo, qtd, saldo, extra.custo_unit ?? (tipo === 'compra' ? extra.custo_total / qtd : i.custo_medio),
      extra.compra_id ?? null, extra.pedido_id ?? null, extra.item_id ?? null, extra.motivo || '', agora(), extra.por || 'sistema');
    return saldo;
  }

  ganchos.itemVendido.push((pedidoId, itemId, p, n) => {
    for (const f of ficha(p.id)) movimentar(f.insumo_id, 'venda', -f.quantidade * n, { pedido_id: pedidoId, item_id: itemId, custo_unit: f.custo_medio });
  });
  ganchos.cancelamento.push((p, usuario) => {
    for (const m of q("SELECT * FROM estoque_movimentos WHERE pedido_id = ? AND tipo = 'venda'").all(p.id)) {
      movimentar(m.insumo_id, 'cancelamento', -m.quantidade, { pedido_id: p.id, item_id: m.item_id, custo_unit: m.custo_unit, motivo: 'Pedido cancelado', por: quemEquipe(usuario) });
    }
  });

  // ---------- Insumos ----------
  function validarInsumo(d, parcial) {
    const out = {};
    if (!parcial || d.nome !== undefined) { const n = String(d.nome || '').trim(); if (n.length < 2 || n.length > 60) throw new Falha(400, 'Nome do insumo: de 2 a 60 caracteres.'); out.nome = n; }
    if (!parcial || d.unidade !== undefined) { if (!UNIDADES[d.unidade]) throw new Falha(400, 'Unidade: un, g ou ml.'); out.unidade = d.unidade; }
    if (d.estoque_minimo !== undefined) { const m = Number(d.estoque_minimo); if (!Number.isInteger(m) || m < 0) throw new Falha(400, 'Estoque mínimo inválido.'); out.estoque_minimo = m; }
    if (d.ativo !== undefined) out.ativo = d.ativo ? 1 : 0;
    return out;
  }
  function listarInsumos() {
    return q('SELECT * FROM insumos ORDER BY ativo DESC, nome').all().map((i) => ({
      ...i, ativo: !!i.ativo, custo_medio: Math.round(i.custo_medio * 100) / 100, valor_estoque: Math.round(Math.max(0, i.estoque) * i.custo_medio),
      abaixo: i.ativo && i.estoque <= i.estoque_minimo,
      produtos: q('SELECT p.id, p.nome, f.quantidade FROM ficha_tecnica f JOIN produtos p ON p.id = f.produto_id WHERE f.insumo_id = ? ORDER BY p.nome').all(i.id),
    }));
  }
  function criarInsumo(usuario, dados) {
    const d = validarInsumo(dados, false);
    const inicial = dados.estoque === undefined || dados.estoque === '' ? 0 : Number(dados.estoque);
    if (!Number.isInteger(inicial) || inicial < 0) throw new Falha(400, 'Estoque inicial inválido.');
    return tx(() => {
      if (q('SELECT 1 FROM insumos WHERE nome = ?').get(d.nome)) throw new Falha(409, `Já existe o insumo ${d.nome}.`);
      const r = q('INSERT INTO insumos (nome, unidade, estoque, estoque_minimo, criado_em) VALUES (?,?,0,?,?)').run(d.nome, d.unidade, d.estoque_minimo ?? 0, agora());
      const id = Number(r.lastInsertRowid);
      if (inicial) movimentar(id, 'inicial', inicial, { motivo: 'Saldo inicial', por: quemEquipe(usuario) });
      auditar(quemEquipe(usuario), 'insumo_criado', d.nome, { ...d, inicial });
      return { id };
    });
  }
  function editarInsumo(usuario, id, dados) {
    const d = validarInsumo(dados, true);
    return tx(() => {
      const i = q('SELECT * FROM insumos WHERE id = ?').get(Number(id));
      if (!i) throw new Falha(404, 'Insumo não encontrado.');
      if (d.unidade && d.unidade !== i.unidade && q("SELECT 1 FROM estoque_movimentos WHERE insumo_id = ? AND tipo <> 'inicial'").get(i.id)) throw new Falha(409, 'A unidade não pode mudar depois de haver compras ou vendas.');
      if (d.nome && q('SELECT 1 FROM insumos WHERE nome = ? AND id <> ?').get(d.nome, i.id)) throw new Falha(409, `Já existe o insumo ${d.nome}.`);
      const campos = Object.keys(d);
      if (campos.length) q(`UPDATE insumos SET ${campos.map((c) => c + ' = ?').join(', ')} WHERE id = ?`).run(...campos.map((c) => d[c]), i.id);
      auditar(quemEquipe(usuario), 'insumo_alterado', i.nome, { antes: Object.fromEntries(campos.map((c) => [c, i[c]])), depois: d });
      return { ok: true };
    });
  }
  // Inventário: informa o que foi contado; o sistema registra a diferença como ajuste com motivo.
  function ajustarEstoque(usuario, id, { contado, motivo }) {
    return tx(() => {
      const i = q('SELECT * FROM insumos WHERE id = ?').get(Number(id));
      if (!i) throw new Falha(404, 'Insumo não encontrado.');
      const c = Number(contado);
      if (!Number.isInteger(c) || c < 0) throw new Falha(400, 'Informe a quantidade contada.');
      const m = String(motivo || '').trim();
      if (m.length < 3) throw new Falha(400, 'Escreva o motivo do ajuste (ex.: inventário, quebra, validade).');
      const dif = c - i.estoque;
      if (dif === 0) return { ok: true, diferenca: 0 };
      movimentar(i.id, 'ajuste', dif, { motivo: m.slice(0, 140), por: quemEquipe(usuario) });
      auditar(quemEquipe(usuario), 'estoque_ajustado', i.nome, { antes: i.estoque, contado: c, motivo: m });
      return { ok: true, diferenca: dif };
    });
  }
  function movimentosInsumo(id) {
    const i = q('SELECT * FROM insumos WHERE id = ?').get(Number(id));
    if (!i) throw new Falha(404, 'Insumo não encontrado.');
    return { insumo: i, movimentos: q(`SELECT m.*, c.nota, f.nome AS fornecedor FROM estoque_movimentos m LEFT JOIN compras c ON c.id = m.compra_id LEFT JOIN fornecedores f ON f.id = c.fornecedor_id
      WHERE m.insumo_id = ? ORDER BY m.id DESC LIMIT 150`).all(i.id).map((m) => ({ ...m, pedido: m.pedido_id ? num(m.pedido_id) : null, por: m.por.split(':').pop() })) };
  }

  // ---------- Ficha técnica ----------
  function salvarFicha(usuario, produtoId, { linhas }) {
    return tx(() => {
      const p = q('SELECT * FROM produtos WHERE id = ?').get(Number(produtoId));
      if (!p) throw new Falha(404, 'Produto não encontrado.');
      if (!Array.isArray(linhas) || linhas.length > 30) throw new Falha(400, 'Ficha inválida.');
      const vistas = new Set();
      for (const l of linhas) {
        const iid = Number(l.insumo_id), qtd = Number(l.quantidade);
        if (!q('SELECT 1 FROM insumos WHERE id = ?').get(iid)) throw new Falha(400, 'Insumo inexistente na ficha.');
        if (!Number.isInteger(qtd) || qtd < 1) throw new Falha(400, 'Quantidade da ficha deve ser um número inteiro maior que zero.');
        if (vistas.has(iid)) throw new Falha(400, 'Insumo repetido na ficha.');
        vistas.add(iid);
      }
      const antes = ficha(p.id).map((f) => `${f.quantidade} ${f.unidade} ${f.nome}`);
      q('DELETE FROM ficha_tecnica WHERE produto_id = ?').run(p.id);
      for (const l of linhas) q('INSERT INTO ficha_tecnica (produto_id, insumo_id, quantidade) VALUES (?,?,?)').run(p.id, Number(l.insumo_id), Number(l.quantidade));
      // Com ficha, o controle passa a ser pelos insumos.
      if (linhas.length) q('UPDATE produtos SET estoque = NULL WHERE id = ?').run(p.id);
      auditar(quemEquipe(usuario), 'ficha_alterada', p.nome, { antes, depois: ficha(p.id).map((f) => `${f.quantidade} ${f.unidade} ${f.nome}`) });
      return { ok: true, custo: custoProduto(p.id) };
    });
  }
  function fichaDoProduto(produtoId) {
    const p = q('SELECT id, nome, preco FROM produtos WHERE id = ?').get(Number(produtoId));
    if (!p) throw new Falha(404, 'Produto não encontrado.');
    const linhas = ficha(p.id).map((f) => ({ ...f, custo: Math.round(f.quantidade * f.custo_medio) }));
    const custo = custoProduto(p.id);
    return { produto: p, linhas, custo, margem: p.preco - custo, margem_pct: p.preco ? Math.round((1 - custo / p.preco) * 1000) / 10 : 0, disponivel: estoqueVirtual(p.id) };
  }

  // ---------- Fornecedores ----------
  function listarFornecedores() {
    return q('SELECT * FROM fornecedores ORDER BY ativo DESC, nome').all().map((f) => ({
      ...f, ativo: !!f.ativo,
      aberto: q("SELECT COALESCE(SUM(valor),0) AS s FROM contas WHERE fornecedor_id = ? AND tipo = 'pagar' AND status = 'aberta'").get(f.id).s,
    }));
  }
  function salvarFornecedor(usuario, id, dados) {
    const nome = String(dados.nome ?? '').trim();
    if (nome.length < 2 || nome.length > 80) throw new Falha(400, 'Nome do fornecedor: de 2 a 80 caracteres.');
    const documento = String(dados.documento || '').trim().slice(0, 30), contato = String(dados.contato || '').trim().slice(0, 120);
    return tx(() => {
      if (q('SELECT 1 FROM fornecedores WHERE nome = ? AND id <> ?').get(nome, Number(id) || 0)) throw new Falha(409, `Já existe o fornecedor ${nome}.`);
      if (id) {
        const f = q('SELECT * FROM fornecedores WHERE id = ?').get(Number(id));
        if (!f) throw new Falha(404, 'Fornecedor não encontrado.');
        q('UPDATE fornecedores SET nome = ?, documento = ?, contato = ?, ativo = ? WHERE id = ?').run(nome, documento, contato, dados.ativo === false ? 0 : 1, f.id);
        auditar(quemEquipe(usuario), 'fornecedor_alterado', nome);
        return { id: f.id };
      }
      const r = q('INSERT INTO fornecedores (nome, documento, contato, criado_em) VALUES (?,?,?,?)').run(nome, documento, contato, agora());
      auditar(quemEquipe(usuario), 'fornecedor_criado', nome);
      return { id: Number(r.lastInsertRowid) };
    });
  }

  // ---------- Compras ----------
  const dataValida = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(new Date(s + 'T12:00').getTime());
  function registrarCompra(usuario, dados) {
    const { fornecedor_id, nota = '', data, vencimento, itens, pagoAgora, idem } = dados || {};
    if (!dataValida(data)) throw new Falha(400, 'Informe a data da compra.');
    if (!dataValida(vencimento)) throw new Falha(400, 'Informe o vencimento da conta.');
    if (!Array.isArray(itens) || !itens.length || itens.length > 60) throw new Falha(400, 'Inclua pelo menos um item na compra.');
    return tx(() => {
      if (idem) { const rep = q('SELECT id FROM compras WHERE idem = ?').get(String(idem)); if (rep) return { id: rep.id, repetida: true }; }
      const f = q('SELECT * FROM fornecedores WHERE id = ? AND ativo = 1').get(Number(fornecedor_id));
      if (!f) throw new Falha(400, 'Escolha o fornecedor.');
      let total = 0;
      const linhas = itens.map((it) => {
        const i = q('SELECT * FROM insumos WHERE id = ?').get(Number(it.insumo_id));
        const qtd = Number(it.quantidade), custo = Number(it.custo_total);
        if (!i) throw new Falha(400, 'Insumo inexistente na compra.');
        if (!Number.isInteger(qtd) || qtd < 1) throw new Falha(400, `Quantidade de ${i.nome} inválida.`);
        if (!Number.isInteger(custo) || custo < 0 || custo > 100000000) throw new Falha(400, `Valor de ${i.nome} inválido.`);
        total += custo;
        return { i, qtd, custo };
      });
      if (total < 1) throw new Falha(400, 'O total da compra precisa ser maior que zero.');
      const r = q('INSERT INTO compras (fornecedor_id, nota, data, total, idem, criado_em, criado_por) VALUES (?,?,?,?,?,?,?)').run(f.id, String(nota).slice(0, 40), data, total, idem ? String(idem) : null, agora(), usuario.id);
      const cid = Number(r.lastInsertRowid);
      for (const l of linhas) {
        q('INSERT INTO compra_itens (compra_id, insumo_id, quantidade, custo_total) VALUES (?,?,?,?)').run(cid, l.i.id, l.qtd, l.custo);
        movimentar(l.i.id, 'compra', l.qtd, { compra_id: cid, custo_total: l.custo, motivo: `Compra ${f.nome}${nota ? ' · NF ' + nota : ''}`, por: quemEquipe(usuario) });
      }
      const conta = api.criarContaInterna({ tipo: 'pagar', categoria: 'Compras', descricao: `Compra #${cid} · ${f.nome}${nota ? ' · NF ' + nota : ''}`, valor: total, vencimento, fornecedor_id: f.id, compra_id: cid }, quemEquipe(usuario));
      auditar(quemEquipe(usuario), 'compra_registrada', `Compra #${cid}`, { fornecedor: f.nome, total, itens: linhas.map((l) => `${l.qtd} ${l.i.unidade} ${l.i.nome}`) });
      if (pagoAgora) api.baixarContaInterna(usuario, conta, { meio: pagoAgora.meio || 'transferencia', referencia: pagoAgora.referencia || '', valor: total });
      return { id: cid, contaId: conta, total };
    });
  }
  function cancelarCompra(usuario, id, { motivo }) {
    return tx(() => {
      const c = q('SELECT * FROM compras WHERE id = ?').get(Number(id));
      if (!c) throw new Falha(404, 'Compra não encontrada.');
      if (c.status === 'cancelada') return { ok: true, repetido: true };
      const m = String(motivo || '').trim();
      if (m.length < 3) throw new Falha(400, 'Escreva o motivo do cancelamento.');
      const conta = q("SELECT * FROM contas WHERE compra_id = ? AND tipo = 'pagar'").get(c.id);
      if (conta?.status === 'baixada') throw new Falha(409, 'A conta desta compra já foi paga. Registre uma devolução ao fornecedor em vez de cancelar.');
      for (const it of q('SELECT ci.*, i.nome, i.estoque FROM compra_itens ci JOIN insumos i ON i.id = ci.insumo_id WHERE compra_id = ?').all(c.id)) {
        if (it.estoque < it.quantidade) throw new Falha(409, `Parte de ${it.nome} desta compra já foi usada. Faça um ajuste de estoque com motivo.`);
      }
      for (const it of q('SELECT * FROM compra_itens WHERE compra_id = ?').all(c.id)) movimentar(it.insumo_id, 'ajuste', -it.quantidade, { compra_id: c.id, motivo: 'Compra cancelada: ' + m, por: quemEquipe(usuario) });
      q("UPDATE compras SET status = 'cancelada' WHERE id = ?").run(c.id);
      if (conta) q("UPDATE contas SET status = 'cancelada', baixa_referencia = ?, baixado_em = ?, baixado_por = ? WHERE id = ?").run('Compra cancelada: ' + m, agora(), usuario.id, conta.id);
      auditar(quemEquipe(usuario), 'compra_cancelada', `Compra #${c.id}`, { motivo: m });
      return { ok: true };
    });
  }
  function listarCompras() {
    return q(`SELECT c.*, f.nome AS fornecedor, e.nome AS por_nome, ct.id AS conta_id, ct.status AS conta_status, ct.vencimento
      FROM compras c JOIN fornecedores f ON f.id = c.fornecedor_id LEFT JOIN equipe e ON e.id = c.criado_por LEFT JOIN contas ct ON ct.compra_id = c.id AND ct.tipo = 'pagar'
      ORDER BY c.id DESC LIMIT 100`).all().map((c) => ({
      ...c, itens: q('SELECT ci.quantidade, ci.custo_total, i.nome, i.unidade FROM compra_itens ci JOIN insumos i ON i.id = ci.insumo_id WHERE compra_id = ?').all(c.id),
    }));
  }

  void UNIDADES;
  return { estoqueVirtual, custoProduto, conferirInsumos, listarInsumos, criarInsumo, editarInsumo, ajustarEstoque, movimentosInsumo, salvarFicha, fichaDoProduto,
    listarFornecedores, salvarFornecedor, registrarCompra, cancelarCompra, listarCompras };
};

},
"/src/modulos/estornos"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Estorno de pedido já recebido (pagamentos de teste): cancela o pedido, devolve cada recebimento
// pelo mesmo meio e mantém a ligação com caixa, contas, repasses e estoque.
const crypto = require('node:crypto');

module.exports = function estornos(ctx) {
  const { q, tx, auditar, quemEquipe, agora, nomeMesa, num, Falha, pedido, turnoAberto, ganchos, api } = ctx;
  const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  function previaEstorno(pedidoId) {
    const p = pedido(pedidoId);
    if (!p) throw new Falha(404, 'Pedido não encontrado.');
    const recs = q(`SELECT r.*, e.nome AS garcom, c.id AS conta_id, c.status AS conta_status, t.fechado_em AS turno_fechado
      FROM recebimentos r LEFT JOIN equipe e ON e.id = r.garcom_id LEFT JOIN contas c ON c.recebimento_id = r.id LEFT JOIN turnos t ON t.id = r.turno_id
      WHERE r.pedido_id = ? AND r.em_ajuste = 0 AND NOT EXISTS (SELECT 1 FROM estornos s WHERE s.recebimento_id = r.id) ORDER BY r.id`).all(p.id);
    const comoFica = (r) => {
      if (r.meio === 'dinheiro') return r.turno_fechado ? 'Turno já fechado: vira conta a pagar "devolução ao cliente".' : `Sai da gaveta de ${r.garcom} como devolução ao cliente.`;
      if (r.conta_status === 'baixada') return 'Repasse já recebido: vira conta a pagar à operadora.';
      return 'A conta a receber da operadora é cancelada.';
    };
    const preparado = q("SELECT COUNT(*) AS n FROM tarefas WHERE pedido_id = ? AND status <> 'na_fila'").get(p.id).n;
    return {
      pedido: { id: p.id, numero: num(p.id), local: p.canal === 'retirada' ? 'Retirada ' + p.codigo : nomeMesa(p.mesa_id), total: p.total, status: p.status },
      recebimentos: recs.map((r) => ({ id: r.id, meio: r.meio, valor: r.valor, garcom: r.garcom, efeito: comoFica(r) })),
      total: recs.reduce((a, r) => a + r.valor, 0),
      sugerirDevolverEstoque: preparado === 0,
    };
  }

  function estornarPedido(usuario, pedidoId, { motivo, devolverEstoque, idem } = {}) {
    const m = String(motivo || '').trim();
    if (m.length < 5) throw new Falha(400, 'Descreva o motivo do estorno.');
    return tx(() => {
      const p = pedido(pedidoId);
      if (!p) throw new Falha(404, 'Pedido não encontrado.');
      if (idem && q('SELECT 1 FROM auditoria WHERE acao = ? AND objeto = ? AND detalhe LIKE ?').get('pedido_estornado', num(p.id), `%"idem":"${String(idem).replace(/[%"_]/g, '')}"%`)) return { ok: true, repetido: true };
      if (p.status === 'cancelado') throw new Falha(409, 'Este pedido já foi cancelado.');
      const previa = previaEstorno(p.id);
      if (!previa.recebimentos.length) throw new Falha(409, 'Este pedido não tem recebimento a estornar. Use Cancelar.');
      const t = turnoAberto();
      const feitos = [];
      for (const pr of previa.recebimentos) {
        const r = q('SELECT r.*, tu.fechado_em AS turno_fechado FROM recebimentos r LEFT JOIN turnos tu ON tu.id = r.turno_id WHERE r.id = ?').get(pr.id);
        const ref = 'ESTORNO-TESTE-' + crypto.randomBytes(5).toString('hex').toUpperCase();
        q('INSERT INTO estornos (recebimento_id, turno_id, valor, referencia, motivo, por, criado_em) VALUES (?,?,?,?,?,?,?)').run(r.id, t ? t.id : r.turno_id, r.valor, ref, m.slice(0, 200), usuario.id, agora());
        let efeito;
        if (r.meio === 'dinheiro') {
          if (!r.turno_fechado) {
            const c = api.caixaDoGarcom(r.turno_id, r.garcom_id, true);
            q('INSERT INTO caixa_movimentos (caixa_id, tipo, valor, motivo, por, criado_em) VALUES (?,?,?,?,?,?)').run(c.id, 'sangria', r.valor, `Devolução ao cliente · estorno ${num(p.id)}`, usuario.id, agora());
            q('UPDATE caixas SET conferido_por = NULL, conferido_em = NULL WHERE id = ?').run(c.id);
            efeito = 'gaveta';
          } else {
            api.criarContaInterna({ tipo: 'pagar', categoria: 'Estornos', descricao: `Devolução em dinheiro · pedido ${num(p.id)} · ${ref}`, valor: r.valor, vencimento: hoje(), meio: 'dinheiro' }, quemEquipe(usuario));
            efeito = 'conta_pagar';
          }
        } else {
          const c = q('SELECT * FROM contas WHERE recebimento_id = ?').get(r.id);
          if (c && c.status === 'aberta') {
            q("UPDATE contas SET status = 'cancelada', baixa_referencia = ?, baixado_em = ?, baixado_por = ? WHERE id = ?").run('Estornada: ' + ref, agora(), usuario.id, c.id);
            efeito = 'conta_cancelada';
          } else {
            api.criarContaInterna({ tipo: 'pagar', categoria: 'Estornos', descricao: `Estorno ${r.meio === 'pix' ? 'Pix' : 'cartão'} (teste) · pedido ${num(p.id)} · ${ref}`, valor: r.valor, vencimento: hoje(), meio: r.meio }, quemEquipe(usuario));
            efeito = 'conta_pagar';
          }
        }
        feitos.push({ recebimento: r.id, meio: r.meio, valor: r.valor, referencia: ref, efeito });
      }
      q("UPDATE pedidos SET status = 'cancelado', cancelado_por = ? WHERE id = ?").run(usuario.id, p.id);
      q("UPDATE tentativas SET status = 'expirada' WHERE pedido_id = ? AND status = 'pendente'").run(p.id);
      q("UPDATE chamados SET status = 'concluido', concluido_em = ? WHERE pedido_id = ? AND status <> 'concluido'").run(agora(), p.id);
      if (devolverEstoque) for (const g of ganchos.cancelamento) g(p, usuario);
      auditar(quemEquipe(usuario), 'pedido_estornado', num(p.id), { motivo: m, total: previa.total, devolverEstoque: !!devolverEstoque, estornos: feitos.map((f) => f.referencia), idem: idem || null });
      return { ok: true, total: previa.total, estornos: feitos };
    });
  }

  return { previaEstorno, estornarPedido };
};

},
"/src/modulos/financeiro"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Contas a pagar e a receber, taxas, líquido previsto e repasses.
// A venda é o recebimento; a conta a receber só acompanha quando o dinheiro do Pix/cartão chega. Baixar a conta não cria outra venda.

module.exports = function financeiro(ctx) {
  const { q, tx, auditar, quemEquipe, agora, Falha, num, ganchos, configNum, nomeMesa, nomeEquipe } = ctx;
  const { local, somaMin } = require('./reservas');
  const hoje = () => local().slice(0, 10);
  const somaDias = (dia, n) => somaMin(dia + 'T12:00', n * 1440).slice(0, 10);
  const dataValida = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(new Date(s + 'T12:00').getTime());
  const MEIOS_BAIXA = { transferencia: 'Transferência', pix: 'Pix', boleto: 'Boleto', dinheiro: 'Dinheiro', cartao: 'Cartão', repasse: 'Repasse da operadora' };
  const NOME_MEIO = { pix: 'Pix (teste)', cartao: 'Cartão (teste)', dinheiro: 'Dinheiro' };

  function criarContaInterna(d, por) {
    const taxa = d.taxa || 0;
    const r = q(`INSERT INTO contas (tipo, categoria, descricao, valor, taxa, liquido, vencimento, fornecedor_id, compra_id, recebimento_id, meio, criado_em, criado_por)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(d.tipo, d.categoria || '', d.descricao, d.valor, taxa, d.valor - taxa, d.vencimento, d.fornecedor_id ?? null, d.compra_id ?? null, d.recebimento_id ?? null, d.meio ?? null, agora(), por);
    return Number(r.lastInsertRowid);
  }

  // Cada Pix ou cartão recebido vira uma conta a receber da operadora, com taxa e prazo da política (valores fictícios até haver fornecedor).
  ganchos.recebimento.push((rec) => {
    if (rec.em_ajuste || !['pix', 'cartao'].includes(rec.meio)) return;
    const bp = configNum(rec.meio === 'pix' ? 'taxa_pix_bp' : 'taxa_cartao_bp', 0);
    const prazo = configNum(rec.meio === 'pix' ? 'prazo_pix_dias' : 'prazo_cartao_dias', 0);
    const p = q('SELECT * FROM pedidos WHERE id = ?').get(rec.pedido_id);
    const dia = local(new Date(rec.criado_em)).slice(0, 10);
    criarContaInterna({ tipo: 'receber', categoria: 'Vendas', descricao: `${NOME_MEIO[rec.meio]} · pedido ${num(p.id)} · ${p.canal === 'retirada' ? 'Retirada ' + p.codigo : nomeMesa(p.mesa_id)}`,
      valor: rec.valor, taxa: Math.round((rec.valor * bp) / 10000), vencimento: somaDias(dia, prazo), recebimento_id: rec.id, meio: rec.meio }, 'sistema');
  });

  function validarConta(d) {
    if (!['pagar', 'receber'].includes(d.tipo)) throw new Falha(400, 'Escolha pagar ou receber.');
    const descricao = String(d.descricao || '').trim();
    if (descricao.length < 3 || descricao.length > 120) throw new Falha(400, 'Descreva a conta (3 a 120 caracteres).');
    const valor = Number(d.valor);
    if (!Number.isInteger(valor) || valor < 1 || valor > 100000000) throw new Falha(400, 'Informe o valor.');
    if (!dataValida(d.vencimento)) throw new Falha(400, 'Informe o vencimento.');
    return { tipo: d.tipo, descricao, valor, vencimento: d.vencimento, categoria: String(d.categoria || '').trim().slice(0, 40), fornecedor_id: d.fornecedor_id ? Number(d.fornecedor_id) : null };
  }
  function criarConta(usuario, dados) {
    const d = validarConta(dados);
    return tx(() => {
      if (d.fornecedor_id && !q('SELECT 1 FROM fornecedores WHERE id = ?').get(d.fornecedor_id)) throw new Falha(400, 'Fornecedor inexistente.');
      const id = criarContaInterna(d, quemEquipe(usuario));
      auditar(quemEquipe(usuario), 'conta_criada', `Conta #${id}`, d);
      return { id };
    });
  }
  function baixarContaInterna(usuario, id, { valor, meio, referencia, data }) {
    const c = q('SELECT * FROM contas WHERE id = ?').get(Number(id));
    if (!c) throw new Falha(404, 'Conta não encontrada.');
    if (c.status !== 'aberta') throw new Falha(409, c.status === 'baixada' ? 'Esta conta já foi baixada.' : 'Esta conta foi cancelada.');
    const v = valor === undefined || valor === null || valor === '' ? (c.tipo === 'receber' ? c.liquido : c.valor) : Number(valor);
    if (!Number.isInteger(v) || v < 0) throw new Falha(400, 'Valor da baixa inválido.');
    if (!MEIOS_BAIXA[meio]) throw new Falha(400, 'Escolha como foi pago ou recebido.');
    if (data !== undefined && data !== '' && !dataValida(data)) throw new Falha(400, 'Data inválida.');
    const quando = data ? new Date(data + 'T12:00').toISOString() : agora();
    const r = q("UPDATE contas SET status = 'baixada', baixa_valor = ?, baixa_meio = ?, baixa_referencia = ?, baixado_em = ?, baixado_por = ? WHERE id = ? AND status = 'aberta'")
      .run(v, meio, String(referencia || '').slice(0, 80), quando, usuario.id, c.id);
    if (r.changes !== 1) throw new Falha(409, 'Esta conta já foi baixada.');
    auditar(quemEquipe(usuario), 'conta_baixada', `Conta #${c.id}`, { tipo: c.tipo, valor: v, meio, referencia });
    return { ok: true };
  }
  const baixarConta = (usuario, id, dados) => tx(() => baixarContaInterna(usuario, id, dados || {}));
  function cancelarConta(usuario, id, { motivo }) {
    return tx(() => {
      const c = q('SELECT * FROM contas WHERE id = ?').get(Number(id));
      if (!c) throw new Falha(404, 'Conta não encontrada.');
      if (c.status !== 'aberta') throw new Falha(409, 'Só contas em aberto podem ser canceladas.');
      if (c.compra_id) throw new Falha(409, 'Esta conta é de uma compra: cancele a compra em Compras.');
      if (c.recebimento_id) throw new Falha(409, 'Esta conta acompanha uma venda: ela é baixada pelo repasse.');
      const m = String(motivo || '').trim();
      if (m.length < 3) throw new Falha(400, 'Escreva o motivo.');
      q("UPDATE contas SET status = 'cancelada', baixa_referencia = ?, baixado_em = ?, baixado_por = ? WHERE id = ?").run('Cancelada: ' + m, agora(), usuario.id, c.id);
      auditar(quemEquipe(usuario), 'conta_cancelada', `Conta #${c.id}`, { motivo: m });
      return { ok: true };
    });
  }
  function descreverConta(c) {
    return { ...c, fornecedor: c.fornecedor_id ? q('SELECT nome FROM fornecedores WHERE id = ?').get(c.fornecedor_id)?.nome : null,
      baixado_por_nome: nomeEquipe(c.baixado_por), vencida: c.status === 'aberta' && c.vencimento < hoje(),
      pedido_id: c.recebimento_id ? q('SELECT pedido_id FROM recebimentos WHERE id = ?').get(c.recebimento_id)?.pedido_id : null };
  }
  function listarContas({ tipo, status } = {}) {
    const t = tipo === 'receber' ? 'receber' : 'pagar';
    const st = ['aberta', 'baixada', 'cancelada'].includes(status) ? status : 'aberta';
    const lista = q(`SELECT * FROM contas WHERE tipo = ? AND status = ? ORDER BY ${st === 'aberta' ? 'vencimento, id' : 'baixado_em DESC, id DESC'} LIMIT 300`).all(t, st).map(descreverConta);
    return { tipo: t, status: st, contas: lista, total: lista.reduce((a, c) => a + c.valor, 0), liquido: lista.reduce((a, c) => a + c.liquido, 0) };
  }
  function resumoFinanceiro() {
    const h = hoje(), sete = somaDias(h, 7);
    const s = (sql, ...a) => q(sql).get(...a).s;
    return {
      hoje: h,
      pagarAberto: s("SELECT COALESCE(SUM(valor),0) s FROM contas WHERE tipo='pagar' AND status='aberta'"),
      pagarVencido: s("SELECT COALESCE(SUM(valor),0) s FROM contas WHERE tipo='pagar' AND status='aberta' AND vencimento < ?", h),
      pagar7: s("SELECT COALESCE(SUM(valor),0) s FROM contas WHERE tipo='pagar' AND status='aberta' AND vencimento <= ?", sete),
      receberAberto: s("SELECT COALESCE(SUM(liquido),0) s FROM contas WHERE tipo='receber' AND status='aberta'"),
      receberTaxas: s("SELECT COALESCE(SUM(taxa),0) s FROM contas WHERE tipo='receber' AND status='aberta'"),
      receber7: s("SELECT COALESCE(SUM(liquido),0) s FROM contas WHERE tipo='receber' AND status='aberta' AND vencimento <= ?", sete),
      repasses: repassesPrevistos(),
      taxas: { pix: configNum('taxa_pix_bp'), cartao: configNum('taxa_cartao_bp'), prazoPix: configNum('prazo_pix_dias'), prazoCartao: configNum('prazo_cartao_dias') },
      ultimosRepasses: q('SELECT r.*, e.nome AS por_nome FROM repasses r LEFT JOIN equipe e ON e.id = r.criado_por ORDER BY r.id DESC LIMIT 20').all(),
    };
  }
  // Agrupa o que a operadora deve depositar, por meio e dia previsto.
  function repassesPrevistos() {
    return q(`SELECT meio, vencimento, COUNT(*) AS n, SUM(valor) AS bruto, SUM(taxa) AS taxas, SUM(liquido) AS liquido, GROUP_CONCAT(id) AS ids
      FROM contas WHERE tipo = 'receber' AND status = 'aberta' AND recebimento_id IS NOT NULL GROUP BY meio, vencimento ORDER BY vencimento, meio`).all()
      .map((r) => ({ ...r, ids: r.ids.split(',').map(Number), nomeMeio: NOME_MEIO[r.meio] }));
  }
  function registrarRepasse(usuario, { meio, ids, recebido, referencia, data }) {
    return tx(() => {
      if (!['pix', 'cartao'].includes(meio)) throw new Falha(400, 'Escolha o meio do repasse.');
      if (!Array.isArray(ids) || !ids.length) throw new Falha(400, 'Escolha as vendas deste repasse.');
      const contas = ids.map((id) => q('SELECT * FROM contas WHERE id = ?').get(Number(id)));
      if (contas.some((c) => !c || c.tipo !== 'receber' || c.status !== 'aberta' || c.meio !== meio)) throw new Falha(409, 'Alguma venda escolhida já foi conciliada ou é de outro meio. A tela foi atualizada.');
      const bruto = contas.reduce((a, c) => a + c.valor, 0), taxas = contas.reduce((a, c) => a + c.taxa, 0), liquido = bruto - taxas;
      const v = Number(recebido);
      if (!Number.isInteger(v) || v < 0) throw new Falha(400, 'Informe o valor que caiu na conta.');
      if (data !== undefined && data !== '' && !dataValida(data)) throw new Falha(400, 'Data inválida.');
      const r = q('INSERT INTO repasses (meio, data, bruto, taxas, liquido_previsto, recebido, diferenca, referencia, criado_em, criado_por) VALUES (?,?,?,?,?,?,?,?,?,?)')
        .run(meio, data || hoje(), bruto, taxas, liquido, v, v - liquido, String(referencia || '').slice(0, 80), agora(), usuario.id);
      const rid = Number(r.lastInsertRowid);
      for (const c of contas) q("UPDATE contas SET status = 'baixada', repasse_id = ?, baixa_valor = liquido, baixa_meio = 'repasse', baixa_referencia = ?, baixado_em = ?, baixado_por = ? WHERE id = ?").run(rid, `Repasse #${rid}`, agora(), usuario.id, c.id);
      auditar(quemEquipe(usuario), 'repasse_registrado', `Repasse #${rid}`, { meio, vendas: contas.length, bruto, taxas, liquido, recebido: v, diferenca: v - liquido });
      return { id: rid, bruto, taxas, liquido, recebido: v, diferenca: v - liquido };
    });
  }
  function salvarTaxas(usuario, d) {
    return tx(() => {
      const regras = { taxa_pix_bp: [0, 2000], taxa_cartao_bp: [0, 2000], prazo_pix_dias: [0, 60], prazo_cartao_dias: [0, 60] };
      for (const [k, [min, max]] of Object.entries(regras)) {
        if (d[k] === undefined) continue;
        const v = Number(d[k]);
        if (!Number.isInteger(v) || v < min || v > max) throw new Falha(400, 'Taxa ou prazo fora do intervalo.');
        q('INSERT INTO config (chave, valor) VALUES (?,?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor').run(k, String(v));
      }
      auditar(quemEquipe(usuario), 'taxas_alteradas', 'configuração', d);
      return { ok: true };
    });
  }

  return { criarContaInterna, baixarContaInterna, criarConta, baixarConta, cancelarConta, listarContas, resumoFinanceiro, registrarRepasse, salvarTaxas };
};

},
"/src/modulos/operacao"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Visão do turno para a gestão: o que está acontecendo agora e com quem está cada pedido.

module.exports = function operacao(ctx) {
  const { q, num, nomeMesa, nomeEquipe, saldo, turnoAberto, ocupacaoAberta, Falha, api } = ctx;
  const { local } = require('./reservas');

  function etapa(p) {
    if (p.status === 'aguardando_pagamento') return { etapa: 'pagamento', texto: 'Aguardando pagamento', com: p.canal === 'retirada' ? 'Cliente ou balcão' : 'Cliente ou garçom' };
    const t = q('SELECT destino, status FROM tarefas WHERE pedido_id = ?').all(p.id);
    const tem = (status) => t.some((x) => x.destino === 'cozinha' && x.status === status);
    if (p.canal === 'retirada' && p.retirado_em) return null;
    if (tem('na_fila')) return { etapa: 'fila', texto: 'Na fila da cozinha', com: 'Cozinha' };
    if (tem('em_preparo')) return { etapa: 'preparo', texto: 'Em preparo', com: 'Cozinha' };
    if (p.canal === 'retirada') return { etapa: 'entrega', texto: 'Pronto para retirar', com: 'Balcão' };
    if (t.some((x) => x.status !== 'entregue')) return { etapa: 'entrega', texto: 'Pronto para levar', com: 'Garçom' };
    return null;
  }

  function operacaoAgora() {
    const t = turnoAberto();
    const pedidos = !t ? [] : q("SELECT * FROM pedidos WHERE turno_id = ? AND status <> 'cancelado' ORDER BY id").all(t.id).flatMap((p) => {
      const e = etapa(p);
      if (!e) return [];
      return [{ id: p.id, numero: num(p.id), local: p.canal === 'retirada' ? 'Retirada ' + p.codigo : nomeMesa(p.mesa_id), ...e, total: p.total,
        saldo: p.status === 'aguardando_pagamento' ? saldo(p).saldo : 0, desde: p.quitado_em || p.criado_em,
        itens: q('SELECT nome, qtd FROM itens WHERE pedido_id = ? ORDER BY id').all(p.id) }];
    });
    const hoje = local().slice(0, 10);
    const conta = (cond) => q(`SELECT COUNT(*) AS n, COALESCE(SUM(valor),0) AS valor FROM contas WHERE tipo = 'pagar' AND status = 'aberta' AND ${cond}`).get(hoje);
    const anterior = q('SELECT id FROM turnos WHERE fechado_em IS NOT NULL ORDER BY id DESC LIMIT 1').get();
    const mesas = q('SELECT * FROM mesas WHERE ativa = 1').all().filter((m) => api.mesaNoSalaoAgora(m));
    return {
      pedidos,
      pedidosNoTurno: t ? q("SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS valor, SUM(canal = 'retirada') AS retirada FROM pedidos WHERE turno_id = ? AND status <> 'cancelado'").get(t.id) : null,
      canceladosNoTurno: t ? q("SELECT COUNT(*) AS n FROM pedidos WHERE turno_id = ? AND status = 'cancelado'").get(t.id).n : 0,
      maisVendidos: t ? q("SELECT i.nome, SUM(i.qtd) AS qtd, SUM(i.qtd * i.preco) AS valor FROM itens i JOIN pedidos p ON p.id = i.pedido_id WHERE p.turno_id = ? AND p.status <> 'cancelado' GROUP BY i.produto_id ORDER BY qtd DESC, valor DESC LIMIT 6").all(t.id) : [],
      contasPagar: { vencidas: conta('vencimento < ?'), hoje: conta('vencimento = ?') },
      turnoAnterior: anterior ? { id: anterior.id, bruto: q('SELECT COALESCE(SUM(valor),0) AS s FROM recebimentos WHERE turno_id = ? AND em_ajuste = 0').get(anterior.id).s } : null,
      chamados: q("SELECT * FROM chamados WHERE status <> 'concluido' ORDER BY id").all().map((c) => ({ id: c.id, mesa: nomeMesa(c.mesa_id), tipo: c.tipo, criado_em: c.criado_em, com: nomeEquipe(c.assumido_por) })),
      mesas: { total: mesas.length, ocupadas: mesas.filter((m) => ocupacaoAberta(m.id)).length },
      estoqueBaixo: api.listarInsumos().filter((i) => i.abaixo).map((i) => ({ id: i.id, nome: i.nome, estoque: i.estoque, unidade: i.unidade, minimo: i.estoque_minimo })),
    };
  }

  // Lista de pedidos da gestão: qualquer período, com situação e busca.
  const SITUACAO = { aberto: "p.status = 'aguardando_pagamento'", pago: "p.status = 'pago'", cancelado: "p.status = 'cancelado'" };
  function listarPedidos({ de, ate, situacao, canal, busca } = {}) {
    const dia = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? s : null);
    const d1 = dia(de) || local().slice(0, 10), d2 = dia(ate) || d1;
    if (d2 < d1) throw new Falha(400, 'A data final é anterior à inicial.');
    const fim = new Date(d2 + 'T00:00'); fim.setDate(fim.getDate() + 1);
    const cond = ['p.criado_em >= ?', 'p.criado_em < ?'], args = [new Date(d1 + 'T00:00').toISOString(), fim.toISOString()];
    if (SITUACAO[situacao]) cond.push(SITUACAO[situacao]);
    if (['mesa', 'retirada'].includes(canal)) { cond.push('p.canal = ?'); args.push(canal); }
    const termo = String(busca || '').trim().slice(0, 60);
    if (termo) {
      const n = Number(termo.replace(/^#?0*/, '')), like = `%${termo.replace(/[%_]/g, '')}%`;
      cond.push(`(p.id = ? OR p.codigo LIKE ? OR p.nome_cliente LIKE ? OR EXISTS (SELECT 1 FROM itens i WHERE i.pedido_id = p.id AND i.nome LIKE ?)
        OR EXISTS (SELECT 1 FROM mesas m WHERE m.id = p.mesa_id AND ('Mesa ' || m.identificador) LIKE ?))`);
      args.push(Number.isInteger(n) && n > 0 ? n : -1, like, like, like, like);
    }
    const onde = cond.join(' AND ');
    const soma = q(`SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN p.status <> 'cancelado' THEN p.total END),0) AS total FROM pedidos p WHERE ${onde}`).get(...args);
    const linhas = q(`SELECT p.* FROM pedidos p WHERE ${onde} ORDER BY p.id DESC LIMIT 300`).all(...args).map((p) => {
      const e = p.status === 'cancelado' ? null : etapa(p), s = saldo(p);
      return { id: p.id, numero: num(p.id), criado_em: p.criado_em, turno_id: p.turno_id, canal: p.canal, local: p.canal === 'retirada' ? 'Retirada ' + p.codigo : nomeMesa(p.mesa_id), cliente: p.nome_cliente || '',
        origem: p.origem === 'cliente' ? 'Celular do cliente' : nomeEquipe(p.garcom_id) || 'Equipe', status: p.status, etapa: e?.texto || (p.status === 'cancelado' ? 'Cancelado' : 'Concluído'), total: p.total, saldo: p.status === 'aguardando_pagamento' ? s.saldo : 0,
        itens: q('SELECT nome, qtd FROM itens WHERE pedido_id = ? ORDER BY id').all(p.id) };
    });
    return { filtros: { de: d1, ate: d2, situacao: situacao || '', canal: canal || '', busca: termo }, quantidade: soma.n, total: soma.total, pedidos: linhas };
  }
  return { operacaoAgora, listarPedidos };
};

},
"/src/modulos/relatorios"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Relatórios por período, canal, meio e garçom, descendo até o lançamento e o pedido; conciliação de um pedido.

module.exports = function relatorios(ctx) {
  const { q, Falha, num, nomeMesa, nomeEquipe, saldo, pedido } = ctx;
  const { local } = require('./reservas');
  const NOME_MEIO = { pix: 'Pix (teste)', cartao: 'Cartão (teste)', dinheiro: 'Dinheiro' };
  const dataValida = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  const inicioUTC = (dia) => new Date(dia + 'T00:00').toISOString();

  // Divide um recebimento entre as categorias do pedido, na proporção dos itens, sem perder centavos.
  function ratear(valor, itens) {
    const total = itens.reduce((a, i) => a + i.valor, 0);
    let resto = valor;
    return itens.map((i, n) => { const v = n === itens.length - 1 ? resto : Math.round((valor * i.valor) / total); resto -= v; return { categoria: i.categoria, valor: v }; });
  }

  function relatorioPeriodo({ de, ate, canal, meio, garcom, turno, busca } = {}, { completo = false } = {}) {
    const h = local().slice(0, 10);
    const d1 = dataValida(de) ? de : h, d2 = dataValida(ate) ? ate : d1;
    if (d2 < d1) throw new Falha(400, 'A data final é anterior à inicial.');
    const fimUTC = new Date(new Date(d2 + 'T00:00').getTime() + 86400000).toISOString();
    const cond = ['r.em_ajuste = 0', 'r.criado_em >= ?', 'r.criado_em < ?'];
    const args = [inicioUTC(d1), fimUTC];
    if (['mesa', 'retirada'].includes(canal)) { cond.push('p.canal = ?'); args.push(canal); }
    if (['pix', 'cartao', 'dinheiro'].includes(meio)) { cond.push('r.meio = ?'); args.push(meio); }
    if (garcom === 'cliente') cond.push('r.garcom_id IS NULL');
    else if (garcom) { cond.push('r.garcom_id = ?'); args.push(Number(garcom)); }
    if (turno) { cond.push('r.turno_id = ?'); args.push(Number(turno)); }
    const termo = String(busca || '').trim().slice(0, 60);
    if (termo) {
      const n = Number(termo.replace(/^#?0*/, '')), like = `%${termo.replace(/[%_]/g, '')}%`;
      cond.push(`(p.id = ? OR r.referencia LIKE ? OR p.codigo LIKE ? OR p.nome_cliente LIKE ?
        OR EXISTS (SELECT 1 FROM itens i WHERE i.pedido_id = p.id AND i.nome LIKE ?)
        OR EXISTS (SELECT 1 FROM mesas m WHERE m.id = p.mesa_id AND ('Mesa ' || m.identificador) LIKE ?))`);
      args.push(Number.isInteger(n) && n > 0 ? n : -1, like, like, like, like, like);
    }
    const lanc = q(`SELECT r.id, r.criado_em, r.meio, r.valor, r.troco, r.referencia, r.garcom_id, r.pedido_id, p.canal, p.mesa_id, p.codigo, p.origem,
        c.taxa, c.liquido, c.status AS conta_status
      FROM recebimentos r JOIN pedidos p ON p.id = r.pedido_id LEFT JOIN contas c ON c.recebimento_id = r.id
      WHERE ${cond.join(' AND ')} ORDER BY r.criado_em, r.id`).all(...args).map((l) => ({
      ...l, numero: num(l.pedido_id), mesa: l.canal === 'retirada' ? 'Retirada ' + l.codigo : nomeMesa(l.mesa_id), garcom: nomeEquipe(l.garcom_id) || 'Cliente (celular)',
      dia: local(new Date(l.criado_em)).slice(0, 10), hora: local(new Date(l.criado_em)).slice(11, 13), taxa: l.conta_status === 'cancelada' ? 0 : l.taxa || 0, liquido: l.conta_status === 'cancelada' ? l.valor : l.liquido ?? l.valor,
    }));
    const agrupar = (chave, rotulo) => {
      const m = new Map();
      for (const l of lanc) {
        const k = chave(l);
        const g = m.get(k) || { chave: k, rotulo: rotulo(l), valor: 0, taxa: 0, qtd: 0, pedidos: new Set() };
        g.valor += l.valor; g.taxa += l.taxa; g.qtd++; g.pedidos.add(l.pedido_id);
        m.set(k, g);
      }
      return [...m.values()].map((g) => ({ ...g, pedidos: g.pedidos.size })).sort((a, b) => b.valor - a.valor);
    };
    const pedidos = [...new Set(lanc.map((l) => l.pedido_id))];
    // Custo dos insumos (CMV) dos pedidos do período, pelo custo médio do momento da venda, líquido de cancelamentos.
    const cmv = pedidos.length ? Math.round(-q(`SELECT COALESCE(SUM(quantidade * custo_unit),0) AS s FROM estoque_movimentos WHERE tipo IN ('venda','cancelamento') AND pedido_id IN (${pedidos.map(() => '?').join(',')})`).get(...pedidos).s) : 0;
    const bruto = lanc.reduce((a, l) => a + l.valor, 0), taxas = lanc.reduce((a, l) => a + l.taxa, 0);
    // Estornos entram no período em que foram feitos (a venda original continua no período dela), com os mesmos filtros.
    const condE = ['r.em_ajuste = 0', 's.criado_em >= ?', 's.criado_em < ?', ...cond.slice(3)];
    const estornos = q(`SELECT s.id, s.valor, s.referencia, s.motivo, s.criado_em, r.meio, r.pedido_id, p.canal, p.mesa_id, p.codigo, e.nome AS por_nome
      FROM estornos s JOIN recebimentos r ON r.id = s.recebimento_id JOIN pedidos p ON p.id = r.pedido_id JOIN equipe e ON e.id = s.por
      WHERE ${condE.join(' AND ')} ORDER BY s.id DESC`).all(...args).map((x) => ({ ...x, numero: num(x.pedido_id), mesa: x.canal === 'retirada' ? 'Retirada ' + x.codigo : nomeMesa(x.mesa_id) }));
    const totEst = estornos.reduce((a, x) => a + x.valor, 0);
    const categorias = new Map(), itensPorPedido = new Map();
    for (const l of lanc) {
      if (!itensPorPedido.has(l.pedido_id)) itensPorPedido.set(l.pedido_id, q('SELECT p.categoria, SUM(i.preco * i.qtd) AS valor FROM itens i JOIN produtos p ON p.id = i.produto_id WHERE i.pedido_id = ? GROUP BY p.categoria ORDER BY p.categoria').all(l.pedido_id));
      for (const x of ratear(l.valor, itensPorPedido.get(l.pedido_id))) categorias.set(x.categoria, (categorias.get(x.categoria) || 0) + x.valor);
    }
    // Vendido e a receber pertencem ao pedido, não ao pagamento: só valem sem filtro de meio, pessoa ou busca.
    const comCanal = ['mesa', 'retirada'].includes(canal);
    const vendas = meio || garcom || termo ? null
      : q(`SELECT * FROM pedidos WHERE status <> 'cancelado' AND criado_em >= ? AND criado_em < ?${comCanal ? ' AND canal = ?' : ''}${turno ? ' AND turno_id = ?' : ''}`)
        .all(inicioUTC(d1), fimUTC, ...(comCanal ? [canal] : []), ...(turno ? [Number(turno)] : []));
    return {
      filtros: { de: d1, ate: d2, canal: canal || '', meio: meio || '', garcom: garcom || '', turno: turno || '', busca: termo },
      vendido: vendas && vendas.reduce((a, p) => a + p.total, 0),
      aReceber: vendas && vendas.filter((p) => p.status === 'aguardando_pagamento').reduce((a, p) => a + saldo(p).saldo, 0),
      porHora: agrupar((l) => l.hora, (l) => l.hora + 'h').sort((a, b) => a.chave.localeCompare(b.chave)),
      porCategoria: [...categorias].map(([chave, valor]) => ({ chave, rotulo: chave, valor })).sort((a, b) => b.valor - a.valor),
      turnos: q('SELECT id, aberto_em, fechado_em FROM turnos ORDER BY id DESC LIMIT 60').all(),
      totais: { bruto, estornos: totEst, taxas, liquido: bruto - totEst - taxas, lancamentos: lanc.length, pedidos: pedidos.length, ticket: pedidos.length ? Math.round(bruto / pedidos.length) : 0, cmv, margem: bruto - totEst - taxas - cmv },
      estornos,
      porDia: agrupar((l) => l.dia, (l) => l.dia).sort((a, b) => a.chave.localeCompare(b.chave)),
      porCanal: agrupar((l) => l.canal, (l) => (l.canal === 'retirada' ? 'Retirada' : 'Mesa')),
      porMeio: agrupar((l) => l.meio, (l) => NOME_MEIO[l.meio]),
      porGarcom: agrupar((l) => (l.garcom_id ? String(l.garcom_id) : 'cliente'), (l) => l.garcom),
      lancamentos: lanc.slice(-500).reverse(),
      garcons: q("SELECT id, nome FROM equipe e WHERE EXISTS (SELECT 1 FROM equipe_perfis p WHERE p.equipe_id = e.id AND p.papel IN ('garcom','caixa')) OR EXISTS (SELECT 1 FROM recebimentos r WHERE r.garcom_id = e.id) ORDER BY nome").all(),
      ...(completo ? { todos: lanc } : {}),
    };
  }

  // CSV para planilha em português: ponto e vírgula, vírgula decimal e BOM.
  // Texto que a planilha leria como fórmula ganha um apóstrofo na frente.
  function relatorioCSV(usuario, filtros) {
    const r = relatorioPeriodo(filtros, { completo: true });
    const cel = (v) => { const t = String(v ?? ''); const s = /^[=+\-@\t\r]/.test(t) ? "'" + t : t; return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const val = (c) => (c / 100).toFixed(2).replace('.', ',');
    const linhas = ['Data;Hora;Pedido;Canal;Local;Meio;Tipo;Valor;Taxa;Responsável;Referência'];
    const linha = (x, tipo, valor, taxa, por) => {
      const l = local(new Date(x.criado_em));
      linhas.push([l.slice(0, 10).split('-').reverse().join('/'), l.slice(11, 16), cel(x.numero), x.canal === 'retirada' ? 'Retirada' : 'Mesa', cel(x.mesa), NOME_MEIO[x.meio], tipo, val(valor), val(taxa), cel(por), cel(x.referencia)].join(';'));
    };
    for (const l of r.todos) linha(l, 'Recebimento', l.valor, l.taxa, l.garcom);
    for (const e of r.estornos) linha(e, 'Estorno', -e.valor, 0, e.por_nome);
    ctx.auditar(ctx.quemEquipe(usuario), 'relatorio_exportado', `${r.filtros.de} a ${r.filtros.ate}`, { linhas: linhas.length - 1 });
    return { arquivo: `kamarote-${r.filtros.de}-a-${r.filtros.ate}.csv`, csv: '﻿' + linhas.join('\r\n') + '\r\n' };
  }

  // Liga o pedido aos movimentos físicos (estoque) e financeiros (recebimentos, contas a receber, repasse, ajustes).
  function conciliacaoPedido(id) {
    const p = pedido(id);
    if (!p) throw new Falha(404, 'Pedido não encontrado.');
    const s = saldo(p);
    return {
      pedido: { id: p.id, numero: num(p.id), canal: p.canal, local: p.canal === 'retirada' ? 'Retirada ' + p.codigo : nomeMesa(p.mesa_id), status: p.status, total: p.total, pago: s.pago, saldo: s.saldo,
        criado_em: p.criado_em, quitado_em: p.quitado_em, origem: p.origem, garcom: nomeEquipe(p.garcom_id), turno_id: p.turno_id },
      historico: q('SELECT quando, quem, acao FROM auditoria WHERE objeto = ? ORDER BY id').all(num(p.id)),
      itens: q('SELECT i.id, i.nome, i.qtd, i.preco, i.observacao, t.status AS tarefa FROM itens i LEFT JOIN tarefas t ON t.item_id = i.id WHERE i.pedido_id = ? ORDER BY i.id').all(p.id),
      estoque: q('SELECT m.tipo, m.quantidade, m.saldo_apos, m.custo_unit, m.item_id, m.quando, ins.nome, ins.unidade FROM estoque_movimentos m JOIN insumos ins ON ins.id = m.insumo_id WHERE m.pedido_id = ? ORDER BY m.id').all(p.id)
        .map((m) => ({ ...m, custo: Math.round(-m.quantidade * m.custo_unit) })),
      recebimentos: q(`SELECT r.id, r.meio, r.valor, r.referencia, r.criado_em, r.em_ajuste, e.nome AS garcom, c.id AS conta_id, c.status AS conta_status, c.taxa, c.liquido, c.vencimento, c.repasse_id
        FROM recebimentos r LEFT JOIN equipe e ON e.id = r.garcom_id LEFT JOIN contas c ON c.recebimento_id = r.id WHERE r.pedido_id = ? ORDER BY r.id`).all(p.id),
      ajustes: q('SELECT id, motivo, valor, status, tratamento, justificativa FROM ajustes WHERE pedido_id = ?').all(p.id),
      estornos: q('SELECT s.id, s.valor, s.referencia, s.motivo, s.criado_em, r.meio, e.nome AS por_nome FROM estornos s JOIN recebimentos r ON r.id = s.recebimento_id JOIN equipe e ON e.id = s.por WHERE r.pedido_id = ? ORDER BY s.id').all(p.id),
    };
  }

  return { relatorioPeriodo, relatorioCSV, conciliacaoPedido };
};

},
"/src/modulos/reservas"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Reservas (com mesas unidas), eventos com mesas temporárias e políticas configuráveis.
// Horários de reserva são guardados em hora local do restaurante: 'AAAA-MM-DDTHH:MM'.
const crypto = require('node:crypto');

const pad = (n) => String(n).padStart(2, '0');
const local = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const somaMin = (s, m) => { const d = new Date(s); d.setMinutes(d.getMinutes() + m); return local(d); };
const horarioValido = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) && !Number.isNaN(new Date(s).getTime());
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const codigoNovo = (n = 6) => Array.from(crypto.randomBytes(n), (b) => ALFABETO[b % ALFABETO.length]).join('');

// Políticas comerciais ainda em definição pela Luna: ficam aqui, editáveis pela gestão.
// `formato` muda só o campo na tela: dinheiro continua guardado em centavos.
const POLITICAS = {
  loja_nome: { grupo: 'loja', rotulo: 'Nome do restaurante', tipo: 'texto', max: 60, minimo: 2, padrao: 'Kamarote Luna' },
  loja_razao: { grupo: 'loja', rotulo: 'Razão social', tipo: 'texto', max: 100 },
  loja_documento: { grupo: 'loja', rotulo: 'CNPJ', tipo: 'texto', max: 18, digitos: [14] },
  loja_inscricao: { grupo: 'loja', rotulo: 'Inscrição estadual', tipo: 'texto', max: 20 },
  loja_telefone: { grupo: 'loja', rotulo: 'Telefone', tipo: 'texto', max: 20, digitos: [10, 11] },
  loja_email: { grupo: 'loja', rotulo: 'E-mail', tipo: 'texto', max: 120 },
  loja_endereco: { grupo: 'loja', rotulo: 'Endereço', tipo: 'texto', max: 140 },
  loja_cidade: { grupo: 'loja', rotulo: 'Cidade e estado', tipo: 'texto', max: 80 },
  loja_cep: { grupo: 'loja', rotulo: 'CEP', tipo: 'texto', max: 9, digitos: [8] },
  loja_horario: { grupo: 'loja', rotulo: 'Horário de funcionamento', tipo: 'texto', max: 120, dica: 'Aparece para o cliente na página inicial. Ex.: Terça a domingo, das 18h às 23h' },
  reserva_duracao_min: { grupo: 'reservas', rotulo: 'Duração de cada reserva (min)', tipo: 'int', min: 30, max: 480 },
  reserva_tolerancia_min: { grupo: 'reservas', rotulo: 'Tolerância de atraso (min)', tipo: 'int', min: 0, max: 120 },
  reserva_abertura: { grupo: 'reservas', rotulo: 'Primeiro horário de reserva', tipo: 'hora' },
  reserva_ultimo_horario: { grupo: 'reservas', rotulo: 'Último horário de reserva', tipo: 'hora' },
  reserva_max_mesas_unidas: { grupo: 'reservas', rotulo: 'Máximo de mesas unidas numa reserva', tipo: 'int', min: 1, max: 10 },
  reserva_valor_mesa_adicional: { grupo: 'reservas', rotulo: 'Valor por mesa adicional (R$)', tipo: 'int', formato: 'dinheiro', min: 0, max: 1000000, dica: 'Deixe 0,00 enquanto não houver cobrança.' },
  reserva_sinal: { grupo: 'reservas', rotulo: 'Sinal da reserva (R$)', tipo: 'int', formato: 'dinheiro', min: 0, max: 1000000, dica: 'Informado ao cliente. A cobrança depende do fornecedor de pagamento.' },
  retirada_ativa: { grupo: 'retirada', rotulo: 'Aceitar pedidos para retirar', tipo: 'bool' },
  retirada_minutos_base: { grupo: 'retirada', rotulo: 'Minutos de balcão', tipo: 'int', min: 0, max: 120 },
  retirada_minutos_por_item_na_fila: { grupo: 'retirada', rotulo: 'Minutos por item na fila da cozinha', tipo: 'int', min: 0, max: 60 },
  caixa_pode_conferir: { grupo: 'caixa', rotulo: 'O perfil Caixa pode conferir gavetas de outras pessoas', tipo: 'bool' },
};

module.exports = function reservas(ctx) {
  const { q, tx, auditar, quemEquipe, agora, Falha, config, configNum, nomeMesa, ganchos, ocupacaoAberta, garantirOcupacao, api } = ctx;
  const ATIVAS = "('confirmada','chegou')";

  // ---------- Políticas ----------
  function politicas() {
    return Object.entries(POLITICAS).map(([chave, p]) => ({ chave, ...p, valor: config(chave, p.padrao || '') }));
  }
  // Dados da casa que qualquer pessoa pode ver.
  function lojaPublica() {
    const v = (k) => config('loja_' + k, POLITICAS['loja_' + k].padrao || '');
    return { nome: v('nome'), telefone: v('telefone'), endereco: [v('endereco'), v('cidade')].filter(Boolean).join(', '), horario: v('horario') };
  }
  function salvarPoliticas(usuario, dados) {
    return tx(() => {
      const mudou = {};
      for (const [chave, v] of Object.entries(dados || {})) {
        const p = POLITICAS[chave];
        if (!p) throw new Falha(400, 'Configuração desconhecida: ' + chave);
        let valor;
        if (p.tipo === 'int') { valor = Number(v); if (!Number.isInteger(valor) || valor < p.min || valor > p.max) throw new Falha(400, `${p.rotulo}: use de ${p.min} a ${p.max}.`); }
        else if (p.tipo === 'hora') { valor = String(v); if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(valor)) throw new Falha(400, `${p.rotulo}: use HH:MM.`); }
        else if (p.tipo === 'texto') {
          valor = String(v ?? '').replace(/\s+/g, ' ').trim();
          if (valor.length > p.max || valor.length < (p.minimo || 0)) throw new Falha(400, `${p.rotulo}: use ${p.minimo ? `de ${p.minimo} a` : 'até'} ${p.max} caracteres.`);
          if (valor && p.digitos && !p.digitos.includes(valor.replace(/\D/g, '').length)) throw new Falha(400, `${p.rotulo}: use ${p.digitos.join(' ou ')} números.`);
          if (valor && chave === 'loja_email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)) throw new Falha(400, 'E-mail: confira o endereço.');
        } else valor = v ? 1 : 0;
        const antes = config(chave, p.padrao || '');
        if (String(antes) !== String(valor)) { q('INSERT INTO config (chave, valor) VALUES (?,?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor').run(chave, String(valor)); mudou[chave] = { antes, depois: valor }; }
      }
      if (Object.keys(mudou).length) auditar(quemEquipe(usuario), 'politicas_alteradas', 'configuração', mudou);
      return { ok: true, alteradas: Object.keys(mudou).length };
    });
  }
  function configPublica() {
    return {
      abertura: config('reserva_abertura'), ultimo: config('reserva_ultimo_horario'), duracao: configNum('reserva_duracao_min'),
      tolerancia: configNum('reserva_tolerancia_min'), sinal: configNum('reserva_sinal'), valorMesaAdicional: configNum('reserva_valor_mesa_adicional'),
      maxPessoas: capacidadeMaxima(), agora: local(),
    };
  }

  // ---------- Eventos ----------
  function validarEvento(d, parcial) {
    const out = {};
    if (!parcial || d.nome !== undefined) { const n = String(d.nome || '').trim(); if (n.length < 2 || n.length > 60) throw new Falha(400, 'Nome do evento: de 2 a 60 caracteres.'); out.nome = n; }
    if (!parcial || d.inicio !== undefined) { if (!horarioValido(d.inicio)) throw new Falha(400, 'Informe o início do evento.'); out.inicio = d.inicio; }
    if (!parcial || d.fim !== undefined) { if (!horarioValido(d.fim)) throw new Falha(400, 'Informe o fim do evento.'); out.fim = d.fim; }
    return out;
  }
  function criarEvento(usuario, dados) {
    const d = validarEvento(dados, false);
    if (d.fim <= d.inicio) throw new Falha(400, 'O fim do evento precisa ser depois do início.');
    return tx(() => {
      const r = q('INSERT INTO eventos (nome, inicio, fim, ativo, criado_em, criado_por) VALUES (?,?,?,1,?,?)').run(d.nome, d.inicio, d.fim, agora(), usuario.id);
      auditar(quemEquipe(usuario), 'evento_criado', d.nome, d);
      return { id: Number(r.lastInsertRowid) };
    });
  }
  function editarEvento(usuario, id, dados) {
    const d = validarEvento(dados, true);
    return tx(() => {
      const e = q('SELECT * FROM eventos WHERE id = ?').get(Number(id));
      if (!e) throw new Falha(404, 'Evento não encontrado.');
      const novo = { ...e, ...d };
      if (novo.fim <= novo.inicio) throw new Falha(400, 'O fim do evento precisa ser depois do início.');
      if (dados.ativo !== undefined) novo.ativo = dados.ativo ? 1 : 0;
      if (!novo.ativo) {
        // Encerrar o evento desativa as mesas temporárias (as ocupadas precisam ser liberadas antes).
        const mesas = q('SELECT * FROM mesas WHERE evento_id = ? AND ativa = 1').all(e.id);
        const ocupadas = mesas.filter((m) => ocupacaoAberta(m.id));
        if (ocupadas.length) throw new Falha(409, `Libere ${ocupadas.map((m) => nomeMesa(m.id)).join(', ')} antes de encerrar o evento.`);
        q('UPDATE mesas SET ativa = 0 WHERE evento_id = ?').run(e.id);
      }
      q('UPDATE eventos SET nome = ?, inicio = ?, fim = ?, ativo = ? WHERE id = ?').run(novo.nome, novo.inicio, novo.fim, novo.ativo, e.id);
      auditar(quemEquipe(usuario), novo.ativo ? 'evento_alterado' : 'evento_encerrado', e.nome, d);
      return { ok: true };
    });
  }
  function mesaDeEvento(usuario, eventoId, dados) {
    const e = q('SELECT * FROM eventos WHERE id = ?').get(Number(eventoId));
    if (!e || !e.ativo) throw new Falha(404, 'Evento não encontrado ou encerrado.');
    return api.criarMesa(usuario, { pode_unir: true, ...dados }, e.id);
  }
  function listarEventos() {
    return q('SELECT * FROM eventos ORDER BY ativo DESC, inicio DESC LIMIT 50').all().map((e) => ({
      ...e, ativo: !!e.ativo, emAndamento: !!e.ativo && e.inicio <= local() && local() < e.fim,
      mesas: q('SELECT id, identificador, lugares, ativa FROM mesas WHERE evento_id = ? ORDER BY identificador').all(e.id).map((m) => ({ ...m, nome: nomeMesa(m.id), ativa: !!m.ativa })),
    }));
  }
  // Mesa de evento só vale dentro da janela do evento.
  function mesaValeNoHorario(m, inicio, fim) {
    if (!m.evento_id) return true;
    const e = q('SELECT * FROM eventos WHERE id = ?').get(m.evento_id);
    return !!e && !!e.ativo && e.inicio <= inicio && fim <= e.fim;
  }
  const mesaNoSalaoAgora = (m) => m.ativa && (!m.evento_id || mesaValeNoHorario(m, local(), local()));

  // ---------- Reservas ----------
  function capacidadeMaxima() {
    const max = configNum('reserva_max_mesas_unidas', 4);
    const unir = q('SELECT lugares FROM mesas WHERE ativa = 1 AND pode_unir = 1 AND evento_id IS NULL ORDER BY lugares DESC LIMIT ?').all(max).reduce((a, m) => a + m.lugares, 0);
    const maior = q('SELECT MAX(lugares) AS l FROM mesas WHERE ativa = 1 AND evento_id IS NULL').get().l || 0;
    return Math.max(unir, maior);
  }
  function mesasLivres(inicio, fim, excetoReserva = 0) {
    const tomadas = new Set(q(`SELECT rm.mesa_id FROM reserva_mesas rm JOIN reservas r ON r.id = rm.reserva_id
      WHERE r.status IN ${ATIVAS} AND r.id <> ? AND r.inicio < ? AND r.fim > ?`).all(excetoReserva, fim, inicio).map((x) => x.mesa_id));
    return q('SELECT * FROM mesas WHERE ativa = 1').all().filter((m) => !tomadas.has(m.id) && mesaValeNoHorario(m, inicio, fim));
  }
  // Escolhe a menor mesa que comporta o grupo; se nenhuma serve, une o menor número de mesas
  // (que podem ser unidas) com a menor sobra de lugares.
  function escolherMesas(livres, pessoas) {
    const sozinha = livres.filter((m) => m.lugares >= pessoas).sort((a, b) => a.lugares - b.lugares || a.id - b.id)[0];
    if (sozinha) return [sozinha];
    const max = configNum('reserva_max_mesas_unidas', 4);
    const unir = livres.filter((m) => m.pode_unir).sort((a, b) => b.lugares - a.lugares || a.id - b.id).slice(0, 24);
    for (let k = 2; k <= Math.min(max, unir.length); k++) {
      let melhor = null;
      const comb = (ini, esc, soma) => {
        if (esc.length === k) { if (soma >= pessoas && (!melhor || soma < melhor.soma)) melhor = { soma, mesas: [...esc] }; return; }
        for (let i = ini; i < unir.length; i++) { esc.push(unir[i]); comb(i + 1, esc, soma + unir[i].lugares); esc.pop(); }
      };
      comb(0, [], 0);
      if (melhor) return melhor.mesas;
    }
    return null;
  }
  function validarReserva(d, equipe) {
    const nome = String(d.nome || '').trim();
    if (nome.length < 2 || nome.length > 60) throw new Falha(400, 'Informe o nome para a reserva.');
    const telefone = String(d.telefone || '').replace(/\D/g, '');
    if (!equipe && (telefone.length < 10 || telefone.length > 13)) throw new Falha(400, 'Informe um telefone com DDD.');
    const pessoas = Number(d.pessoas);
    if (!Number.isInteger(pessoas) || pessoas < 1 || pessoas > 80) throw new Falha(400, 'Informe quantas pessoas.');
    if (!horarioValido(d.inicio)) throw new Falha(400, 'Escolha dia e horário.');
    const hhmm = d.inicio.slice(11);
    const ab = config('reserva_abertura'), ult = config('reserva_ultimo_horario');
    const dentro = ab <= ult ? hhmm >= ab && hhmm <= ult : hhmm >= ab || hhmm <= ult;
    if (!dentro && !equipe) throw new Falha(400, `Reservas de ${ab} a ${ult}.`);
    if (d.inicio < somaMin(local(), -5)) throw new Falha(400, 'Esse horário já passou.');
    if (d.inicio > somaMin(local(), 60 * 24 * 90)) throw new Falha(400, 'Reservas com até 90 dias de antecedência.');
    return { nome, telefone, pessoas, inicio: d.inicio, observacao: String(d.observacao || '').slice(0, 200) };
  }
  function sugestoes(pessoas, inicio, duracao) {
    const out = [];
    for (const delta of [-30, 30, -60, 60, 90, -90]) {
      const ini = somaMin(inicio, delta);
      if (ini < local()) continue;
      const hhmm = ini.slice(11);
      if (hhmm < config('reserva_abertura') || hhmm > config('reserva_ultimo_horario')) continue;
      if (escolherMesas(mesasLivres(ini, somaMin(ini, duracao)), pessoas)) out.push(ini);
      if (out.length === 3) break;
    }
    return out.sort();
  }
  // Horários do dia, de meia em meia hora, com a disponibilidade para o tamanho do grupo.
  function disponibilidade(dia, pessoas) {
    if (!horarioValido(dia + 'T00:00')) throw new Falha(400, 'Escolha um dia.');
    const n = Number(pessoas);
    if (!Number.isInteger(n) || n < 1 || n > 80) throw new Falha(400, 'Informe quantas pessoas.');
    const duracao = configNum('reserva_duracao_min', 120), limite = somaMin(local(), 60 * 24 * 90);
    const ab = config('reserva_abertura'), ult = config('reserva_ultimo_horario');
    const fim = ab <= ult ? `${dia}T${ult}` : somaMin(`${dia}T${ult}`, 1440);
    const horarios = [];
    for (let ini = `${dia}T${ab}`; ini <= fim; ini = somaMin(ini, 30)) {
      const passou = ini < local() || ini > limite;
      const mesas = passou ? null : escolherMesas(mesasLivres(ini, somaMin(ini, duracao)), n);
      horarios.push({ inicio: ini, hora: ini.slice(11), livre: !!mesas, passou, unidas: !!mesas && mesas.length > 1 });
    }
    return { dia, pessoas: n, horarios };
  }
  function criarReserva(dados, usuario = null, clienteId = null) {
    const d = validarReserva(dados, !!usuario);
    const idem = dados.idem ? String(dados.idem).slice(0, 80) : null;
    return tx(() => {
      if (idem) { const rep = q('SELECT codigo FROM reservas WHERE idem = ?').get(idem); if (rep) return { ...verReserva(rep.codigo), repetida: true }; }
      const duracao = configNum('reserva_duracao_min', 120);
      const fim = somaMin(d.inicio, duracao);
      // BEGIN IMMEDIATE: duas solicitações ao mesmo tempo não pegam a mesma mesa.
      const mesas = escolherMesas(mesasLivres(d.inicio, fim), d.pessoas);
      if (!mesas) {
        const alt = sugestoes(d.pessoas, d.inicio, duracao);
        throw Object.assign(new Falha(409, `Não há mesas para ${d.pessoas} pessoa(s) nesse horário.` + (alt.length ? ` Horários livres: ${alt.map((h) => h.slice(11)).join(', ')}.` : ' Tente outro dia.')), { sugestoes: alt });
      }
      const adicionais = mesas.length - 1;
      const valor = adicionais * configNum('reserva_valor_mesa_adicional', 0);
      let codigo;
      do codigo = codigoNovo(); while (q('SELECT 1 FROM reservas WHERE codigo = ?').get(codigo));
      const r = q(`INSERT INTO reservas (codigo, nome, telefone, pessoas, inicio, fim, status, observacao, origem, mesas_adicionais, valor_adicional, idem, criado_em, criado_por, cliente_id)
        VALUES (?,?,?,?,?,?, 'confirmada', ?,?,?,?,?,?,?,?)`).run(codigo, d.nome, d.telefone, d.pessoas, d.inicio, fim, d.observacao, usuario ? 'equipe' : 'cliente', adicionais, valor, idem, agora(), usuario?.id ?? null, clienteId);
      const rid = Number(r.lastInsertRowid);
      for (const m of mesas) q('INSERT INTO reserva_mesas (reserva_id, mesa_id) VALUES (?,?)').run(rid, m.id);
      auditar(usuario ? quemEquipe(usuario) : 'cliente', 'reserva_criada', 'Reserva ' + codigo, { pessoas: d.pessoas, inicio: d.inicio, mesas: mesas.map((m) => m.identificador) });
      return { ...verReserva(codigo), repetida: false };
    });
  }
  function mesasDaReserva(rid) {
    return q('SELECT m.id, m.identificador, m.lugares FROM reserva_mesas rm JOIN mesas m ON m.id = rm.mesa_id WHERE rm.reserva_id = ? ORDER BY m.identificador').all(rid)
      .map((m) => ({ ...m, nome: nomeMesa(m.id) }));
  }
  function descrever(r) {
    const mesas = mesasDaReserva(r.id);
    return { id: r.id, codigo: r.codigo, nome: r.nome, telefone: r.telefone, pessoas: r.pessoas, inicio: r.inicio, fim: r.fim, status: r.status, observacao: r.observacao, origem: r.origem,
      mesas, unidas: mesas.length > 1, mesas_adicionais: r.mesas_adicionais, valor_adicional: r.valor_adicional,
      tolerancia_ate: somaMin(r.inicio, configNum('reserva_tolerancia_min', 15)), atrasada: r.status === 'confirmada' && local() > somaMin(r.inicio, configNum('reserva_tolerancia_min', 15)),
      atualizado_em: r.atualizado_em, atualizado_por: r.atualizado_por ? q('SELECT nome FROM equipe WHERE id = ?').get(r.atualizado_por)?.nome : null };
  }
  function verReserva(codigo) {
    const r = q('SELECT * FROM reservas WHERE codigo = ?').get(String(codigo || '').toUpperCase());
    if (!r) throw new Falha(404, 'Reserva não encontrada. Confira o código.');
    const d = descrever(r);
    // O cliente não precisa ver o telefone completo nem quem alterou.
    return { ...d, telefone: d.telefone ? '•••• ' + d.telefone.slice(-4) : '', atualizado_por: undefined, sinal: configNum('reserva_sinal', 0) };
  }
  function cancelarReservaCliente(codigo) {
    return tx(() => {
      const r = q('SELECT * FROM reservas WHERE codigo = ?').get(String(codigo || '').toUpperCase());
      if (!r) throw new Falha(404, 'Reserva não encontrada.');
      if (r.status === 'cancelada') return { ok: true, repetido: true };
      if (r.status !== 'confirmada') throw new Falha(409, 'Esta reserva não pode mais ser cancelada pelo link. Fale com o restaurante.');
      q("UPDATE reservas SET status = 'cancelada', atualizado_em = ? WHERE id = ?").run(agora(), r.id);
      auditar('cliente', 'reserva_cancelada', 'Reserva ' + r.codigo);
      return { ok: true };
    });
  }
  const TRANS = { chegou: ['confirmada'], nao_compareceu: ['confirmada'], cancelada: ['confirmada'], concluida: ['chegou'] };
  function mudarReserva(usuario, id, status) {
    return tx(() => {
      const r = q('SELECT * FROM reservas WHERE id = ?').get(Number(id));
      if (!r) throw new Falha(404, 'Reserva não encontrada.');
      if (r.status === status) return { ok: true, repetido: true };
      if (!TRANS[status]?.includes(r.status)) throw new Falha(409, 'Esta reserva já mudou de situação. A tela foi atualizada.');
      if (status === 'nao_compareceu' && local() < r.inicio) throw new Falha(409, 'Só dá para marcar falta depois do horário da reserva.');
      const mesas = mesasDaReserva(r.id);
      if (status === 'chegou') {
        const ocupadas = mesas.filter((m) => ocupacaoAberta(m.id));
        if (ocupadas.length) throw new Falha(409, `${ocupadas.map((m) => m.nome).join(', ')} ainda está ocupada. Libere antes de sentar a reserva.`);
        for (const m of mesas) garantirOcupacao(m.id);
      }
      q('UPDATE reservas SET status = ?, atualizado_em = ?, atualizado_por = ? WHERE id = ?').run(status, agora(), usuario.id, r.id);
      auditar(quemEquipe(usuario), 'reserva_' + status, 'Reserva ' + r.codigo, { mesas: mesas.map((m) => m.identificador) });
      return { ok: true };
    });
  }
  function editarReserva(usuario, id, dados) {
    return tx(() => {
      const r = q('SELECT * FROM reservas WHERE id = ?').get(Number(id));
      if (!r) throw new Falha(404, 'Reserva não encontrada.');
      if (r.status !== 'confirmada') throw new Falha(409, 'Só reservas confirmadas podem ser alteradas.');
      const d = validarReserva({ nome: r.nome, telefone: r.telefone, observacao: r.observacao, ...dados, pessoas: dados.pessoas ?? r.pessoas, inicio: dados.inicio ?? r.inicio }, true);
      const fim = somaMin(d.inicio, configNum('reserva_duracao_min', 120));
      const mesas = escolherMesas(mesasLivres(d.inicio, fim, r.id), d.pessoas);
      if (!mesas) throw new Falha(409, `Não há mesas para ${d.pessoas} pessoa(s) nesse horário. A reserva continua como estava.`);
      q('UPDATE reservas SET nome = ?, telefone = ?, pessoas = ?, inicio = ?, fim = ?, observacao = ?, mesas_adicionais = ?, valor_adicional = ?, atualizado_em = ?, atualizado_por = ? WHERE id = ?')
        .run(d.nome, d.telefone, d.pessoas, d.inicio, fim, d.observacao, mesas.length - 1, (mesas.length - 1) * configNum('reserva_valor_mesa_adicional', 0), agora(), usuario.id, r.id);
      q('DELETE FROM reserva_mesas WHERE reserva_id = ?').run(r.id);
      for (const m of mesas) q('INSERT INTO reserva_mesas (reserva_id, mesa_id) VALUES (?,?)').run(r.id, m.id);
      auditar(quemEquipe(usuario), 'reserva_alterada', 'Reserva ' + r.codigo, { antes: { pessoas: r.pessoas, inicio: r.inicio }, depois: { pessoas: d.pessoas, inicio: d.inicio }, mesas: mesas.map((m) => m.identificador) });
      return { ok: true };
    });
  }
  function listarReservas(dia) {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(String(dia || '')) ? dia : local().slice(0, 10);
    const mesas = q('SELECT * FROM mesas WHERE ativa = 1 ORDER BY evento_id IS NOT NULL, ambiente, CAST(identificador AS INTEGER), identificador').all()
      .filter((m) => !m.evento_id || q('SELECT 1 FROM eventos WHERE id = ? AND ativo = 1 AND substr(inicio,1,10) <= ? AND substr(fim,1,10) >= ?').get(m.evento_id, d, d))
      .map((m) => ({ id: m.id, nome: nomeMesa(m.id), lugares: m.lugares, ambiente: m.ambiente }));
    return { dia: d, abertura: config('reserva_abertura'), ultimo: config('reserva_ultimo_horario'), duracao: configNum('reserva_duracao_min', 120), agora: local(), mesas, reservas: q("SELECT * FROM reservas WHERE substr(inicio, 1, 10) = ? ORDER BY inicio, id").all(d).map(descrever) };
  }
  // Para o salão: reservas de hoje que ainda vão chegar ou estão sentadas, por mesa.
  function reservasDoSalao() {
    const hoje = local().slice(0, 10);
    return q(`SELECT * FROM reservas WHERE status IN ${ATIVAS} AND substr(inicio, 1, 10) = ? ORDER BY inicio`).all(hoje).map(descrever);
  }

  // Liberar a última mesa de uma reserva sentada conclui a reserva.
  ganchos.liberacao.push((mesaId) => {
    for (const r of q("SELECT r.* FROM reservas r JOIN reserva_mesas rm ON rm.reserva_id = r.id WHERE rm.mesa_id = ? AND r.status = 'chegou'").all(mesaId)) {
      if (mesasDaReserva(r.id).every((m) => !ocupacaoAberta(m.id))) {
        q("UPDATE reservas SET status = 'concluida', atualizado_em = ? WHERE id = ?").run(agora(), r.id);
        auditar('sistema', 'reserva_concluida', 'Reserva ' + r.codigo);
      }
    }
  });

  return { politicas, salvarPoliticas, lojaPublica, configPublica, criarEvento, editarEvento, mesaDeEvento, listarEventos, mesaNoSalaoAgora,
    disponibilidade, criarReserva, verReserva, cancelarReservaCliente, mudarReserva, editarReserva, listarReservas, reservasDoSalao, horaLocal: local, somaMin };
};
module.exports.local = local;
module.exports.somaMin = somaMin;

},
"/src/modulos/retirada"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Retirada no balcão: pedido sem mesa, pagamento de teste, previsão que se atualiza e entrega única conferindo o código.
const crypto = require('node:crypto');

const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const codigoNovo = () => Array.from(crypto.randomBytes(6), (b) => ALFABETO[b % ALFABETO.length]).join('');
const ETAPAS = { aguardando_pagamento: 'Aguardando pagamento', recebido: 'Pedido recebido', em_preparo: 'Em preparo', pronto: 'Pronto para retirar', retirado: 'Retirado', cancelado: 'Cancelado' };

module.exports = function retirada(ctx) {
  const { q, tx, auditar, quemEquipe, agora, Falha, configNum, num, pedido, saldo, turnoAberto, montarVenda, inserirItens, resumoPedidoEquipe, cardapio, ganchos, nomeEquipe, api } = ctx;
  const emMin = (min) => new Date(Date.now() + min * 60000).toISOString();

  function etapaDe(p) {
    if (p.status === 'cancelado') return 'cancelado';
    if (p.status === 'aguardando_pagamento') return 'aguardando_pagamento';
    if (p.retirado_em) return 'retirado';
    const t = q('SELECT status, destino FROM tarefas WHERE pedido_id = ?').all(p.id);
    if (t.some((x) => x.status === 'em_preparo')) return 'em_preparo';
    if (t.some((x) => x.status === 'na_fila')) return 'recebido';
    return 'pronto';
  }
  // Previsão = balcão + maior tempo de preparo do pedido + fila da cozinha à frente.
  function calcularPrevisaoMin(pedidoId) {
    const maior = q("SELECT COALESCE(MAX(p.tempo_preparo),0) AS m FROM itens i JOIN produtos p ON p.id = i.produto_id WHERE i.pedido_id = ? AND i.destino = 'cozinha'").get(pedidoId).m;
    if (!maior) return configNum('retirada_minutos_base', 5);
    const fila = q("SELECT COUNT(*) AS n FROM tarefas WHERE destino = 'cozinha' AND status IN ('na_fila','em_preparo') AND pedido_id <> ?").get(pedidoId).n;
    return configNum('retirada_minutos_base', 5) + maior + fila * configNum('retirada_minutos_por_item_na_fila', 2);
  }
  function registrar(p, etapa, previsao, nota, por) {
    q('INSERT INTO retirada_historico (pedido_id, etapa, previsao_em, nota, quando, por) VALUES (?,?,?,?,?,?)').run(p.id, etapa, previsao, nota || '', agora(), por);
  }

  ganchos.quitacao.push((p, quem) => {
    if (p.canal !== 'retirada') return;
    const prev = emMin(calcularPrevisaoMin(p.id));
    q('UPDATE pedidos SET previsao_em = ? WHERE id = ?').run(prev, p.id);
    registrar(p, etapaDe(p) === 'pronto' ? 'pronto' : 'recebido', prev, 'Pagamento confirmado.', quem);
  });
  ganchos.tarefa.push((t, novo, usuario) => {
    const p = pedido(t.pedido_id);
    if (p.canal !== 'retirada') return;
    const etapa = etapaDe(p);
    const ultimo = q('SELECT etapa FROM retirada_historico WHERE pedido_id = ? ORDER BY id DESC LIMIT 1').get(p.id)?.etapa;
    if (etapa === ultimo) return;
    if (etapa === 'em_preparo') {
      // Ao começar o preparo, a previsão passa a contar do tempo real de cozinha.
      const maior = q("SELECT COALESCE(MAX(pr.tempo_preparo),0) AS m FROM itens i JOIN produtos pr ON pr.id = i.produto_id WHERE i.pedido_id = ? AND i.destino = 'cozinha'").get(p.id).m;
      const prev = emMin(maior + configNum('retirada_minutos_base', 5));
      q('UPDATE pedidos SET previsao_em = ? WHERE id = ?').run(prev, p.id);
      registrar(p, 'em_preparo', prev, 'A cozinha começou o preparo.', quemEquipe(usuario));
    } else if (etapa === 'pronto') {
      q('UPDATE pedidos SET previsao_em = ? WHERE id = ?').run(agora(), p.id);
      registrar(p, 'pronto', agora(), 'Pode vir buscar.', quemEquipe(usuario));
    }
  });

  function infoPublica() {
    return { ativa: configNum('retirada_ativa', 1) === 1, aberto: !!turnoAberto(), cardapio: cardapio().filter((p) => p.disponivel), estimativaMin: estimativaAgora() };
  }
  function estimativaAgora() {
    const fila = q("SELECT COUNT(*) AS n FROM tarefas WHERE destino = 'cozinha' AND status IN ('na_fila','em_preparo')").get().n;
    return configNum('retirada_minutos_base', 5) + 15 + fila * configNum('retirada_minutos_por_item_na_fila', 2);
  }

  function criarRetirada(sessao, dados, usuario = null, clienteId = null) {
    const { itens, observacao = '', idem } = dados || {};
    if (!idem || typeof idem !== 'string' || idem.length > 80) throw new Falha(400, 'Envio sem identificador. Atualize a página e tente de novo.');
    const nome = String(dados.nome || '').trim();
    if (nome.length < 2 || nome.length > 60) throw new Falha(400, 'Informe o nome de quem vai retirar.');
    const telefone = String(dados.telefone || '').replace(/\D/g, '');
    if (!usuario && (telefone.length < 10 || telefone.length > 13)) throw new Falha(400, 'Informe um telefone com DDD.');
    return tx(() => {
      const rep = q('SELECT * FROM pedidos WHERE sessao_cliente = ? AND idem = ?').get(sessao, idem);
      if (rep) return { codigo: rep.codigo, pedidoId: rep.id, repetido: true };
      if (!usuario && configNum('retirada_ativa', 1) !== 1) throw new Falha(409, 'A retirada está pausada agora. Tente mais tarde.');
      const turno = turnoAberto();
      if (!turno) throw new Falha(409, 'O restaurante está fechado agora. A retirada abre junto com o turno.');
      const { total, venda } = montarVenda(itens);
      let codigo;
      do codigo = codigoNovo(); while (q('SELECT 1 FROM pedidos WHERE codigo = ?').get(codigo));
      const r = q(`INSERT INTO pedidos (canal, turno_id, sessao_cliente, idem, total, status, observacao, criado_em, origem, garcom_id, codigo, nome_cliente, telefone, cliente_id)
        VALUES ('retirada', ?,?,?,?, 'aguardando_pagamento', ?,?,?,?,?,?,?,?)`).run(turno.id, sessao, idem, total, String(observacao).slice(0, 300), agora(), usuario ? usuario.papel : 'cliente', usuario?.id ?? null, codigo, nome, telefone, clienteId);
      const pid = Number(r.lastInsertRowid);
      inserirItens(pid, venda);
      registrar({ id: pid }, 'aguardando_pagamento', null, 'Pedido criado.', usuario ? quemEquipe(usuario) : 'cliente');
      auditar(usuario ? quemEquipe(usuario) : 'cliente', 'retirada_criada', num(pid), { codigo, total });
      return { codigo, pedidoId: pid, repetido: false };
    });
  }
  const porCodigo = (codigo) => {
    const p = q("SELECT * FROM pedidos WHERE canal = 'retirada' AND codigo = ?").get(String(codigo || '').toUpperCase());
    if (!p) throw new Falha(404, 'Pedido de retirada não encontrado. Confira o código.');
    return p;
  };
  function historico(pid) {
    return q('SELECT etapa, previsao_em, nota, quando FROM retirada_historico WHERE pedido_id = ? ORDER BY id').all(pid).map((h) => ({ ...h, titulo: ETAPAS[h.etapa] || (h.etapa === 'ajuste' ? 'Previsão ajustada' : h.etapa) }));
  }
  function verRetirada(codigo) {
    const p = porCodigo(codigo);
    const etapa = etapaDe(p);
    const s = saldo(p);
    return {
      codigo: p.codigo, numero: num(p.id), nome: p.nome_cliente.split(' ')[0], etapa, etapaNome: ETAPAS[etapa], total: p.total, pago: s.pago, saldo: s.saldo,
      previsao_em: p.previsao_em, retirado_em: p.retirado_em, criado_em: p.criado_em,
      recusa: resumoPedidoEquipe(p).recusa,
      itens: q('SELECT nome, qtd, preco, observacao FROM itens WHERE pedido_id = ? ORDER BY id').all(p.id),
      pixPendente: q("SELECT meio, valor, referencia FROM tentativas WHERE pedido_id = ? AND status = 'pendente'").get(p.id) || null,
      historico: historico(p.id), filaNaFrente: q("SELECT COUNT(DISTINCT pedido_id) AS n FROM tarefas WHERE destino = 'cozinha' AND status IN ('na_fila','em_preparo') AND pedido_id < ?").get(p.id).n,
    };
  }
  function pixRetirada(codigo, dados) {
    return tx(() => {
      const p = porCodigo(codigo);
      return ctx.criarPixInterno(p, { valor: saldo(p).saldo, idem: dados?.idem }, 'cliente', dados?.meio === 'cartao' ? 'cartao' : 'pix');
    });
  }
  function cancelarPixRetirada(codigo) {
    return tx(() => {
      const p = porCodigo(codigo);
      q("UPDATE tentativas SET status = 'expirada' WHERE pedido_id = ? AND status = 'pendente'").run(p.id);
      return { ok: true };
    });
  }
  function listarRetiradas() {
    const limite = new Date(Date.now() - 3 * 3600000).toISOString();
    return q("SELECT * FROM pedidos WHERE canal = 'retirada' AND ((status <> 'cancelado' AND retirado_em IS NULL) OR criado_em > ?) ORDER BY retirado_em IS NOT NULL, status = 'cancelado', id").all(limite).map((p) => ({
      ...resumoPedidoEquipe(p), canal: 'retirada', codigo: p.codigo, nome: p.nome_cliente, telefone: p.telefone, etapa: etapaDe(p), etapaNome: ETAPAS[etapaDe(p)],
      previsao_em: p.previsao_em, retirado_em: p.retirado_em, retirado_por: nomeEquipe(p.retirado_por), historico: historico(p.id),
    }));
  }
  function ajustarPrevisao(usuario, pedidoId, { minutos, nota }) {
    return tx(() => {
      const p = pedido(pedidoId);
      if (!p || p.canal !== 'retirada') throw new Falha(404, 'Pedido de retirada não encontrado.');
      if (p.status !== 'pago' || p.retirado_em) throw new Falha(409, 'Só dá para ajustar a previsão de pedido pago que ainda não foi retirado.');
      const m = Number(minutos);
      if (!Number.isInteger(m) || m < 0 || m > 240) throw new Falha(400, 'Informe em quantos minutos fica pronto (0 a 240).');
      const n = String(nota || '').trim();
      if (n.length < 3) throw new Falha(400, 'Escreva o motivo. O cliente vê esta mensagem.');
      const prev = emMin(m);
      q('UPDATE pedidos SET previsao_em = ? WHERE id = ?').run(prev, p.id);
      registrar(p, 'ajuste', prev, n.slice(0, 160), quemEquipe(usuario));
      auditar(quemEquipe(usuario), 'retirada_previsao', num(p.id), { minutos: m, nota: n });
      return { ok: true, previsao_em: prev };
    });
  }
  function entregarRetirada(usuario, pedidoId, { codigo }) {
    return tx(() => {
      const p = pedido(pedidoId);
      if (!p || p.canal !== 'retirada') throw new Falha(404, 'Pedido de retirada não encontrado.');
      if (p.retirado_em) throw new Falha(409, `Este pedido já foi retirado às ${new Date(p.retirado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} (entregue por ${nomeEquipe(p.retirado_por)}).`);
      if (p.status !== 'pago') throw new Falha(409, 'O pedido ainda não está pago.');
      if (String(codigo || '').trim().toUpperCase() !== p.codigo) throw new Falha(409, 'O código não confere. Peça ao cliente o código mostrado no celular.');
      if (etapaDe(p) !== 'pronto') throw new Falha(409, 'Ainda há itens em preparo na cozinha.');
      const r = q('UPDATE pedidos SET retirado_em = ?, retirado_por = ? WHERE id = ? AND retirado_em IS NULL').run(agora(), usuario.id, p.id);
      if (r.changes !== 1) throw new Falha(409, 'Este pedido já foi retirado.');
      q("UPDATE tarefas SET status = 'entregue', atualizada_em = ?, atualizada_por = ? WHERE pedido_id = ? AND status <> 'entregue'").run(agora(), usuario.id, p.id);
      registrar(p, 'retirado', null, 'Entregue no balcão.', quemEquipe(usuario));
      auditar(quemEquipe(usuario), 'retirada_entregue', num(p.id), { codigo: p.codigo });
      return { ok: true };
    });
  }
  function criarRetiradaEquipe(usuario, dados) { return criarRetirada(`${usuario.papel}:${usuario.id}`, dados, usuario); }

  void api;
  return { infoRetirada: infoPublica, criarRetirada, criarRetiradaEquipe, verRetirada, pixRetirada, cancelarPixRetirada, listarRetiradas, ajustarPrevisao, entregarRetirada, etapaRetirada: etapaDe };
};

},
"/ferramentas/trazer-turno"(module, exports, require, __dirname, process, Buffer) {
'use strict';
// Traz o turno aberto da demonstração para a hora atual, mantendo os intervalos entre os acontecimentos.
// Assim os pedidos fictícios não aparecem com horas de atraso. Pode rodar com o sistema ligado.
// Só funciona se o turno aberto tiver vindo de dados-ficticios.js. Valores, saldos e turnos fechados não mudam.
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { gravarCopia } = require('../src/copias');

const arquivo = process.argv[2] || path.join(__dirname, '..', 'dados', 'kamarote.db');
const db = new DatabaseSync(arquivo);
db.exec('PRAGMA busy_timeout = 5000');
const sair = (texto) => { console.log(texto); db.close(); process.exit(0); };

const turno = db.prepare('SELECT * FROM turnos WHERE fechado_em IS NULL').get();
if (!turno) sair('Não há turno aberto. Abra um turno na Gestão.');
const DO_TURNO = `SELECT id FROM pedidos WHERE turno_id = ${turno.id}`;
const FICTICIOS = `${DO_TURNO} AND idem LIKE 'ficticio-%'`;
if (!db.prepare(`SELECT COUNT(*) AS n FROM (${FICTICIOS})`).get().n) sair('O turno aberto não tem pedidos fictícios. Nada foi alterado.');

const ALVOS = [
  ['turnos', ['aberto_em'], `id = ${turno.id}`],
  ['pedidos', ['criado_em', 'quitado_em', 'previsao_em', 'retirado_em'], `turno_id = ${turno.id}`],
  ['recebimentos', ['criado_em'], `turno_id = ${turno.id}`],
  ['estornos', ['criado_em'], `turno_id = ${turno.id}`],
  ['ajustes', ['criado_em', 'resolvido_em'], `turno_id = ${turno.id}`],
  ['caixas', ['contado_em', 'conferido_em'], `turno_id = ${turno.id}`],
  ['caixa_movimentos', ['criado_em'], `caixa_id IN (SELECT id FROM caixas WHERE turno_id = ${turno.id})`],
  ['tentativas', ['criada_em', 'confirmada_em'], `pedido_id IN (${DO_TURNO})`],
  ['tarefas', ['liberada_em', 'atualizada_em'], `pedido_id IN (${DO_TURNO})`],
  ['retirada_historico', ['quando', 'previsao_em'], `pedido_id IN (${DO_TURNO})`],
  ['estoque_movimentos', ['quando'], `pedido_id IN (${DO_TURNO})`],
  ['ocupacoes', ['aberta_em', 'encerrada_em'], `aberta_em >= '${turno.aberto_em}'`],
  ['chamados', ['criado_em', 'assumido_em', 'concluido_em'], `criado_em >= '${turno.aberto_em}'`],
  ['contas', ['criado_em'], `recebimento_id IN (SELECT id FROM recebimentos WHERE turno_id = ${turno.id})`],
  // No histórico, só as linhas dos pedidos fictícios acompanham.
  ['auditoria', ['quando'], `objeto IN (SELECT '#' || printf('%04d', id) FROM (${FICTICIOS}))`],
];
const ultimo = Math.max(...ALVOS.filter(([t]) => ['pedidos', 'tarefas', 'chamados', 'ocupacoes'].includes(t)).flatMap(([t, colunas, onde]) =>
  colunas.filter((c) => c !== 'previsao_em').map((c) => Date.parse(db.prepare(`SELECT MAX(${c}) AS m FROM ${t} WHERE ${onde}`).get().m || turno.aberto_em))));
const segundos = Math.floor((Date.now() - ultimo) / 1000);
if (Math.abs(segundos) < 300) sair('O turno já está na hora atual. Nada foi alterado.');

const copia = arquivo === ':memory:' ? null : gravarCopia(db, arquivo, 'antes-de-trazer-turno');
const dia = (ms) => { const d = new Date(ms); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
const dias = Math.round((dia(Date.now()) - dia(ultimo)) / 86400000);
db.exec('BEGIN IMMEDIATE');
try {
  for (const [tabela, colunas, onde] of ALVOS.slice().reverse()) {
    const novos = colunas.map((c) => `${c} = CASE WHEN ${c} IS NULL THEN NULL ELSE strftime('%Y-%m-%dT%H:%M:%fZ', ${c}, '${segundos} seconds') END`);
    db.exec(`UPDATE ${tabela} SET ${novos.join(', ')} WHERE ${onde}`);
  }
  if (dias) db.exec(`UPDATE contas SET vencimento = date(vencimento, '${dias} days') WHERE status = 'aberta' AND recebimento_id IN (SELECT id FROM recebimentos WHERE turno_id = ${turno.id})`);
  db.exec('COMMIT');
} catch (e) { db.exec('ROLLBACK'); throw e; }
sair(`Pronto. O turno ${turno.id} foi trazido para agora. Cópia de segurança: ${copia}. Atualize as telas abertas com F5.`);

},
"/package.json"(module, exports, require, __dirname, process, Buffer) {
module.exports = {"version":"0.2.0"};
}
};
function carregar(id, de) {
  if (id.startsWith('node:')) return node.modulos[id];
  if (id[0] === '.') { const p = de.split('/').slice(0, -1); for (const x of id.split('/')) { if (x === '..') p.pop(); else if (x !== '.') p.push(x); } id = '/' + p.filter(Boolean).join('/'); }
  if (prontos[id]) return prontos[id].exports;
  if (!codigo[id]) throw new Error('Módulo ausente: ' + id);
  const m = prontos[id] = { exports: {} };
  const exigir = (x) => carregar(x, id);
  exigir.main = null;
  try { codigo[id](m, m.exports, exigir, id.split('/').slice(0, -1).join('/') || '/', processo, node && node.Buffer); } catch (e) { delete prontos[id]; throw e; }
  return m.exports;
}
node = carregar('node-no-navegador', '');
carregar('servidor-no-navegador', '');
})();

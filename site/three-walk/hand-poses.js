import {gripFrame,gripMotion} from './grip-motion.js?v=street-r3';
// Original Xile V34 authored grip poses; now scoped to a single fullscreen session.
export function mountPoses(view){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.id='exp-carry-view';svg.setAttribute('viewBox','0 0 330 250');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.setAttribute('hidden','');
 const poses=Object.freeze({tea:'tea',soda:'soda','unsweetened-oolong':'oolong',noodles:'bowl','carry-phone':'phone',dog:'magnet',notes:'notebook',bookmark:'bookmark','pair-bookmark':'pair-bookmark'});
 const cloth='fill="url(#carry-cloth)" stroke="#223a35" stroke-width="1.7"';
 const cuff='fill="url(#carry-cuff)" stroke="#3f5850" stroke-width="1.35"';
 const hand='fill="url(#carry-hand)" stroke="var(--carry-edge)" stroke-width="1.12"';
 const fold='fill="none" stroke="var(--carry-shade)" stroke-width="1.14" stroke-linecap="round"';
 const light='fill="none" stroke="var(--carry-highlight)" stroke-width="1.35" stroke-opacity=".58" stroke-linecap="round"';
 const seam='fill="none" stroke="#abc1b5" stroke-width="1.4" opacity=".3"';
 svg.innerHTML=`
  <defs>
   <linearGradient id="carry-cloth" x1=".1" y1="0" x2=".8" y2="1"><stop stop-color="#687f77"/><stop offset=".52" stop-color="#3c5750"/><stop offset="1" stop-color="#243832"/></linearGradient>
   <linearGradient id="carry-cuff" x1="0" y1="0" x2=".85" y2="1"><stop stop-color="#71887d"/><stop offset=".54" stop-color="#526c64"/><stop offset="1" stop-color="#30483f"/></linearGradient>
   <radialGradient id="carry-hand" cx=".3" cy=".23" r=".98"><stop stop-color="var(--carry-light)"/><stop offset=".50" stop-color="var(--carry-base)"/><stop offset="1" stop-color="var(--carry-shade)"/></radialGradient>
   <linearGradient id="carry-tea-metal" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#254839"/><stop offset=".30" stop-color="#91af72"/><stop offset=".60" stop-color="#639863"/><stop offset="1" stop-color="#285347"/></linearGradient>
   <linearGradient id="carry-soda-metal" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#812f17"/><stop offset=".25" stop-color="#e78236"/><stop offset=".50" stop-color="#f8a447"/><stop offset="1" stop-color="#a24c25"/></linearGradient>
   <linearGradient id="carry-tea-lid" x1="0" y1="0" x2="1" y2=".5"><stop stop-color="#88a392"/><stop offset=".42" stop-color="#edf0d5"/><stop offset=".7" stop-color="#c4d3ac"/><stop offset="1" stop-color="#6b8b79"/></linearGradient>
   <linearGradient id="carry-bowl-wall" x1="0" y1="0" x2=".79" y2="1"><stop stop-color="#dc8a60"/><stop offset=".49" stop-color="#b8644d"/><stop offset="1" stop-color="#773d3a"/></linearGradient>
   <radialGradient id="carry-broth" cx=".4" cy=".36" r=".81"><stop stop-color="#f2be73"/><stop offset=".71" stop-color="#c77c45"/><stop offset="1" stop-color="#a4563b"/></radialGradient>
   <linearGradient id="carry-phone-edge" x1="0" y1="0" x2="1" y2=".6"><stop stop-color="#829e8b"/><stop offset=".45" stop-color="#386454"/><stop offset="1" stop-color="#1b3c36"/></linearGradient>
   <linearGradient id="carry-phone-screen" x1="0" y1="0" x2=".83" y2="1"><stop stop-color="#e4eed8"/><stop offset=".51" stop-color="#aac7b0"/><stop offset="1" stop-color="#789d8a"/></linearGradient>
   <linearGradient id="carry-oolong" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#341e16"/><stop offset=".23" stop-color="#ae6a2e"/><stop offset=".45" stop-color="#b07735"/><stop offset=".62" stop-color="#7b4420"/><stop offset="1" stop-color="#3b2418"/></linearGradient>
   <linearGradient id="carry-oolong-label" x1="0" y1="0" x2="1" y2=".1"><stop stop-color="#b49151"/><stop offset=".38" stop-color="#efe1aa"/><stop offset="1" stop-color="#c4a666"/></linearGradient>
   <linearGradient id="carry-magnet-face" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#ffd084"/><stop offset=".63" stop-color="#e8994f"/><stop offset="1" stop-color="#ac592f"/></linearGradient>
   <linearGradient id="carry-book-green" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#6b9b76"/><stop offset=".58" stop-color="#477b60"/><stop offset="1" stop-color="#294d3f"/></linearGradient>
   <clipPath id="carry-bowl-top"><ellipse cx="139" cy="111" rx="74" ry="26"/></clipPath>
  </defs>
  <g class="exp-carry-pose" data-pose="tea" stroke-linejoin="round">
   <path d="M326 252H173q9-13 37-38l19-22 17-18 38 16 46 27z" ${cloth}/>
   <path d="M202 237q29-26 42-44m-20 45 26-23m7-15 38 25" ${seam}/>
   <path d="m220 211 16-34 33 13-10 24q-22-10-39-3z" ${cuff}/><path d="M229 205q14-2 28 6m-25-11q14-1 28 6" ${seam}/>
   <g transform="rotate(-9 186 158)">
    <path d="M244 195q-11 7-26-2-8-4-15-10l-16-17-26-2-23-20-3-31q3-10 16-10l28 10 15 12 24 7q14 4 18 18l11 35z" ${hand}/>
    <path d="M125 77q36-13 73 0l-2 94q-5 11-34 12-28 0-34-13z" fill="url(#carry-tea-metal)" stroke="#264e3c" stroke-width="1.6"/>
    <path d="M129 85q31 7 67 0l-.3 8q-31 8-65 .1zM131 160q31 8 65-1l-.2 7q-33 9-64 1z" fill="#e1df99" opacity=".83"/>
    <path d="M135 93q3 3 3 19v39" stroke="#eaffc9" opacity=".28" stroke-width="3" fill="none"/>
    <ellipse cx="162" cy="126" rx="22" ry="25" fill="#f0e4af" stroke="#d9d88f" stroke-width="1.2"/>
    <path d="M162 139q0-13 6-21m-6 14q-7-12-11-12m13 4q-1-11 13-15-1 10-13 15zm-4 4q-11-3-12-13 10 1 12 13z" fill="#63875a" stroke="#496b52" stroke-width="1.1"/>
    <ellipse cx="162" cy="77" rx="37" ry="12" fill="url(#carry-tea-lid)" stroke="#487166" stroke-width="1.6"/>
    <ellipse cx="162" cy="77" rx="32" ry="8.7" fill="#acbd9c" stroke="#e8efd2" stroke-width="1.1"/>
    <ellipse cx="167" cy="77" rx="9" ry="3.7" fill="#648471"/><path d="M157 76q12-3 12-.5t-11 3z" fill="#e8ebcb" opacity=".81"/>
    <g data-contact="curl">
     <path d="M129 107q-9-1-12 6-2 4 1 7 3 4 13 1l7-3q3-4-1-7-3-2-8-4zM129 123q-10-1-12 5-2 4 2 7 3 3 17 0 4-1 5-5 0-4-5-5zM131 137q-9-1-11 4-3 4 2 7 4 3 15-.5 4-2 3-5-1-4-5-5zM133 150q-8-1-10 4-2 4 3 7 7 2 13-3 3-4-1-6z" ${hand}/>
     <path d="M131 121q5-1 8-3m-6 18 5-2m-3 14 4-2m-3 13 3-2" ${fold} opacity=".71"/>
     <path d="M244 195q-16 7-29-4-13-12-21-18-8-7-10-15-14-12-17-18-4-8 1-11 5-3 12 2l15 11q12-3 22 4 10 7 15 20l14 20z" ${hand}/>
     <path d="M170 132q6 0 10 5l6 5m9 10q7 0 13 4m4 7q9 7 12 14" ${light}/><path d="M190 153q6 1 9 5m-8-8 12 6m14 17 9 12" ${fold}/>
    </g>
   </g>
  </g>
  <g class="exp-carry-pose" data-pose="soda" stroke-linejoin="round">
   <path d="M326 252H173q9-13 37-38l19-22 17-18 38 16 46 27z" ${cloth}/>
   <path d="M202 237q29-26 42-44m-20 45 26-23m7-15 38 25" ${seam}/>
   <path d="m220 211 16-34 33 13-10 24q-22-10-39-3z" ${cuff}/><path d="M229 205q14-2 28 6m-25-11q14-1 28 6" ${seam}/>
   <g transform="rotate(-11 186 158)">
    <path d="M244 195q-11 7-26-2-8-4-15-10l-16-17-26-2-23-20-3-31q3-10 16-10l28 10 15 12 24 7q14 4 18 18l11 35z" ${hand}/>
    <g data-prop-art="soda">
    <path d="M125 77q36-13 73 0l-2 94q-5 11-34 12-28 0-34-13z" fill="url(#carry-soda-metal)" stroke="#813f29" stroke-width="1.6"/>
    <path d="M129 85q31 7 67 0l-.3 8q-31 8-65 .1zM131 160q31 8 65-1l-.2 7q-33 9-64 1z" fill="#ffdf9f" opacity=".83"/>
    <path d="M135 93q3 3 3 19v39" stroke="#fff7dd" opacity=".28" stroke-width="3" fill="none"/>
    <ellipse cx="162" cy="126" rx="22" ry="25" fill="#ea8237" stroke="#ffe7ac" stroke-width="1.2"/>
    <path d="M145 126q16 22 33 0z" fill="#ffbd4c" stroke="#fff2b5" stroke-width="1.1"/><path d="M150 127l11 13v-13m12 0-12 13" fill="none" stroke="#fff2b5" stroke-width="1"/><circle cx="151" cy="116" r="2.3" fill="#ffe4a3"/><circle cx="174" cy="110" r="2.6" fill="none" stroke="#ffdf9e" stroke-width="1"/><text x="161" y="104" text-anchor="middle" fill="#fff1cc" font-size="6.6" font-weight="700" font-family="system-ui,sans-serif">柑橘气泡饮</text>
    <ellipse cx="162" cy="77" rx="37" ry="12" fill="url(#carry-tea-lid)" stroke="#487166" stroke-width="1.6"/>
    <ellipse cx="162" cy="77" rx="32" ry="8.7" fill="#acbd9c" stroke="#e8efd2" stroke-width="1.1"/>
    <ellipse cx="167" cy="77" rx="9" ry="3.7" fill="#648471"/><path d="M157 76q12-3 12-.5t-11 3z" fill="#e8ebcb" opacity=".81"/>
    </g>
    <g data-contact="soda-curl">
     <path d="M129 107q-9-1-12 6-2 4 1 7 3 4 13 1l7-3q3-4-1-7-3-2-8-4zM129 123q-10-1-12 5-2 4 2 7 3 3 17 0 4-1 5-5 0-4-5-5zM131 137q-9-1-11 4-3 4 2 7 4 3 15-.5 4-2 3-5-1-4-5-5zM133 150q-8-1-10 4-2 4 3 7 7 2 13-3 3-4-1-6z" ${hand}/>
     <path d="M131 121q5-1 8-3m-6 18 5-2m-3 14 4-2m-3 13 3-2" ${fold} opacity=".71"/>
     <path d="M244 195q-16 7-29-4-13-12-21-18-8-7-10-15-14-12-17-18-4-8 1-11 5-3 12 2l15 11q12-3 22 4 10 7 15 20l14 20z" ${hand}/>
     <path d="M170 132q6 0 10 5l6 5m9 10q7 0 13 4m4 7q9 7 12 14" ${light}/><path d="M190 153q6 1 9 5m-8-8 12 6m14 17 9 12" ${fold}/>
    </g>
   </g>
  </g>
  <g class="exp-carry-pose" data-pose="oolong" stroke-linejoin="round">
   <path d="M330 253H169q18-23 42-45l24-34 35 12 30 28z" ${cloth}/>
   <path d="M186 241q37-32 52-56m-15 51 21-26" ${seam}/>
   <path d="m216 211 17-33 34 13-13 22q-15-6-38-2z" ${cuff}/>
   <g transform="rotate(-9 183 148)">
    <path d="M245 195q-15 10-32-2-12-10-24-15l-40-8-14-21 0-29q1-10 15-12l34 8q18 6 30 18 10 12 14 27l16 22z" ${hand}/>
    <path d="M145 61v9q-2 11-13 17-11 7-11 23v63q0 12 9 15 28 8 61 0 8-4 8-15v-62q0-15-11-23-13-6-14-18v-9z" fill="url(#carry-oolong)" stroke="#503521" stroke-width="1.5"/>
    <path d="M146 66h28m-47 34q31-11 65-.5m-65 70q27 7 67 .4m-64 7q29 9 61 .5" stroke="#e3aa63" opacity=".55" fill="none" stroke-width="1.25"/>
    <path d="M123 111q41 7 74-.8v46q-34 8-74 .1z" fill="url(#carry-oolong-label)" stroke="#a18653" stroke-width="1.15"/>
    <path d="M135 126h42m-42 17h43" stroke="#8c6f3c" stroke-width="1.15" opacity=".65"/>
    <text x="139" y="138" font-size="10" font-family="system-ui,sans-serif" font-weight="850" fill="#4a3b22">乌龙茶</text>
    <path d="M148 60q-4 13-9 21t-9 21v56" stroke="#f8d8a1" opacity=".39" stroke-width="2.3" fill="none" stroke-linecap="round"/>
    <rect x="142" y="53" width="35" height="13" rx="3.5" fill="#363831" stroke="#232c26" stroke-width="1.25"/>
    <path d="M146 55v9m4-9v9m4-9v9m4-9v9m4-9v9m4-9v9m4-9v9m4-9v9" opacity=".5" stroke="#c0c1a2" stroke-width="1"/>
    <g data-contact="bottle-grip">
     <path d="M127 114q-12-2-15 4-2 4 4 7 7 2 14-2 4-4-3-9zm1 13q-12-1-14 5-2 4 4 6 6 2 13-2 3-4-3-9zm1 13q-9-1-11 4-2 4 4 6 5 2 11-2 2-4-4-8zm3 13q-8-1-10 4-1 3 4 5 5 1 9-3 2-3-3-6z" ${hand}/>
     <path d="M245 197q-16 7-28-2-10-6-20-15-7-7-14-17l-15-12q-9-8-5-14 4-5 12-.7l18 9q12-3 24 6 12 8 16 20l12 14z" ${hand}/>
     <path d="M167 139q5-1 12 4l8 4m13 9q10 1 20 14m-93-46 4-2m-3 16 5-2m-2 14 4-2" ${light}/>
     <path d="M188 156q9 4 13 8m-3-11 10 6m15 16 6 12" ${fold}/>
    </g>
   </g>
  </g>
  <g class="exp-carry-pose" data-pose="bowl" stroke-linejoin="round">
   <path d="M-5 253q26-48 61-81l23-11 19 22-42 39-31 31z" ${cloth}/><path d="M335 252H172q18-15 41-46l16-20 24-4 34 25z" ${cloth}/>
   <path d="M5 239q23-27 45-42m159 40q24-28 36-37l37 17" ${seam}/>
   <path d="M53 177q15-10 24-14l20 22-18 13q-10-12-26-21zm161 34 14-25 28 .3 4 12-19 18q-10-7-27-5z" ${cuff}/>
   <path d="M70 177q-2-18-9-21-10-5-13-16-4-14 6-19 6-2 10 5l13 18 26 16q15 7 10 16-4 5-14 4l-13 13zM249 197q-9 10-21 13-10-5-15-16l-26-16q-7-6-3-14 4-8 15-7l17 3 16-13q11-8 17-3 7 5 3 16l-5 11 6 13z" ${hand}/>
   <path d="M59 110q80-20 160 0l-21 64q-7 17-25 23-37 10-81-3-12-4-17-19z" fill="url(#carry-bowl-wall)" stroke="#826049" stroke-width="1.5"/>
   <path d="M73 142q65 35 137 1l-4 12q-64 34-130-2z" fill="#ffe6ab" opacity=".85"/>
   <path d="M79 161q61 32 120 2m-107 25q44 18 81 5" stroke="#eda67a" fill="none" stroke-width="1.35" opacity=".69"/>
   <ellipse cx="139" cy="111" rx="82" ry="32" fill="#fae4b4" stroke="#835945" stroke-width="1.45"/>
   <ellipse cx="139" cy="111" rx="74" ry="26" fill="url(#carry-broth)" stroke="#b8754a" stroke-width="1.2"/>
   <g clip-path="url(#carry-bowl-top)">
    <ellipse cx="130" cy="103" rx="51" ry="10" fill="#ffe4ae" opacity=".29"/>
    <path d="M77 120q20-29 55-17t51 1m-90 19q28-14 46-2t52-8m-74-13q-10 8 12 13t38-6m-59 19q23-8 34 4 12 4 39-9m-15-27q-15 4 3 13 8 4 13-1" fill="none" stroke="#ffe2a5" stroke-width="2.45" stroke-linecap="round"/>
    <path d="m107 99 5 3m-10 22 6-2m44-21 7 3m-9 19 5 3m41-15 7-2m-32 19 4 1m-35-31 4 1" fill="none" stroke="#426b42" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M176 97q10-9 18 .3 4 6-5 10-12 3-17-2-2-5 4-8z" fill="#fff0cd"/><ellipse cx="184" cy="101" rx="5" ry="3.2" fill="#e6ab52"/>
   </g>
   <path d="M67 122q63 31 136 3" fill="none" stroke="#fff1d1" stroke-width="2" opacity=".64"/>
   <g data-contact="support">
    <path d="M85 186q-13-3-16-12l-10-18q-7-11-8-19-1-6 3-9 5-3 9 3l14 17 13 8q9 6 6 13-3 4-8 3l9 7-3 8z" ${hand}/>
    <path d="M64 156q9 2 16 7m-7 1 11 5m-18-26q.5 4 4 6" ${fold}/><path d="M55 133q4-1 8 5m12 15q9 3 14 8" ${light}/>
    <path d="M244 198q-7 10-15 10-19-7-34-20-8-5-12-12-2-4 1-6 4-4 10 0l10 7-6-10q-3-6 2-8 5-2 9 2l7 7-.9-10q-2-7 4-9 6-1 8 7l4 13q10 3 14 13l2 9z" ${hand}/>
    <path d="M199 173q6 2 11 8m-2-15 10 12m3-22q5 6 6 13m-34 9q5 7 13 10" ${fold}/><path d="M187 171q3-2 7 2m10-11q4 1 8 6m9-14q3 1 5 6m8 13q6 3 8 9" ${light}/>
   </g>
  </g>
  <g class="exp-carry-pose" data-pose="phone" stroke-linejoin="round">
   <path d="M332 251H170q14-15 26-29l34-49 37 10 27 31z" ${cloth}/><path d="M190 238q25-23 42-45m-12 46q20-17 25-26m11-4 35 25" ${seam}/>
   <path d="M214 209q13-24 18-32l35 12-13 25q-17-9-40-5z" ${cuff}/>
   <g transform="rotate(-11 201 158)">
    <path d="M242 202q-14 4-28-6l-25-22q-17-8-39-17l-19-28q-3-8 1-13 6-5 13 1l13 9 17 4 18-4q18-4 31 7 13 9 14 21 2 15 11 36z" ${hand}/>
    <rect x="135" y="46" width="76" height="130" rx="12" fill="url(#carry-phone-edge)" stroke="#152f2b" stroke-width="1.8"/>
    <rect x="137" y="46" width="69" height="127" rx="11" fill="#152d29" stroke="#c1d7ba" stroke-opacity=".58" stroke-width="1.4"/>
    <rect x="141" y="51" width="61" height="116" rx="8.5" fill="url(#carry-phone-screen)"/>
    <path d="M145 120q14-13 26-9 15 4 31-10v49q-14 9-31 3-14-4-30 4v-33z" fill="#518973" opacity=".43"/>
    <path d="M142 71q27-16 45-18l-23 84-15 27q-8-2-8-13z" fill="#fffbdb" opacity=".17"/>
    <rect x="162" y="54" width="19" height="4.2" rx="2.1" fill="#2b4a43"/><circle cx="181" cy="56.2" r="1" fill="#8fa9ab"/>
    <text x="149" y="77" font-family="system-ui,sans-serif" font-size="6.5" font-weight="800" fill="#264438">喜乐街区</text>
    <g stroke="#f2ffe3" stroke-width="1.32" stroke-linecap="round" stroke-linejoin="round">
     <rect x="148" y="85" width="18" height="17" rx="4" fill="#4d866d" stroke="none"/><path d="m152 94 5-5 5 5-5 4z" fill="none"/>
     <rect x="174" y="85" width="18" height="17" rx="4" fill="#639286" stroke="none"/><path d="M178 91h10v6h-10zm.5.5 4.5 3 4.5-3" fill="none"/>
     <rect x="148" y="108" width="18" height="17" rx="4" fill="#bb9a5d" stroke="none"/><path d="M152 116l5-4 5 4v6h-10z" fill="none"/>
     <rect x="174" y="108" width="18" height="17" rx="4" fill="#577a6d" stroke="none"/><path d="M178 116h10m-5-4v8" fill="none"/>
    </g>
    <path d="M160 160h20" stroke="#304a41" stroke-width="1.9" stroke-linecap="round"/><path d="M208 82v19" fill="none" stroke="#acc5a8" stroke-width="1.7" stroke-linecap="round"/>
    <g data-contact="phone-grip">
     <path d="M137 123q-9-1-12 4-2 4 2 7 3 2 12-2 4-3-2-9zm1 13q-8-1-11 4-2 5 3 7 3 1 11-3 4-3-3-8zm1 13q-7-1-9 4-1 5 4 6 4 1 8-4 2-3-3-6z" ${hand}/>
     <path d="M242 199q-16 7-30-1-11-5-23-18-5-6-8-11l-15-12q-7-6-4-12 3-4 9 0l18 11 11-2q-2-10 4-13 5-3 10 2l10 14q8 1 15 15l10 18z" ${hand}/>
     <path d="M167 146q4 0 9 5l12 8m14-16q3-3 7 1m6 13q9 8 12 16" ${light}/><path d="M188 167q8 1 14 9m-7-13 10 8m16 7 9 11" ${fold}/>
    </g>
   </g>
  </g>
  <g class="exp-carry-pose" data-pose="magnet" stroke-linejoin="round">
   <path d="M333 251H173q11-13 30-29l25-29 12-18 32 14 30 26z" ${cloth}/>
   <path d="M197 241q31-26 41-46m-8 39 22-22m7-9 31 27" ${seam}/>
   <path d="m222 209 17-34 33 13-12 26q-16-10-38-5z" ${cuff}/>
   <g transform="rotate(-10 182 159)">
    <path d="M243 198q-13 2-27-8-16-8-23-19-13-6-26-7-10 0-15-8-4-9 2-14 6-5 15 0l19 8 6-12q3-7 10-9 8-1 11 6l7 18q12 5 17 15l13 21z" ${hand}/>
    <path d="M141 148q-11 1-17-8-5-7-3-17 1-9 8-13l-.5-12q-.5-14 5-21 4-4 10 .2 9 4 18 16 8-1 17 .5 9-11 19-13 7-1 9 5 3 7 1 21 9 8 10 17 2 11-6 18-11 10-36 12-17 2-31-5z" transform="translate(3 3)" fill="#5d3935" stroke="#5d3935" stroke-width="3"/>
    <g data-prop-art="magnet">
     <path data-contact-surface d="M141 148q-11 1-17-8-5-7-3-17 1-9 8-13l-.5-12q-.5-14 5-21 4-4 10 .2 9 4 18 16 8-1 17 .5 9-11 19-13 7-1 9 5 3 7 1 21 9 8 10 17 2 11-6 18-11 10-36 12-17 2-31-5z" fill="#fff4db" stroke="#a88d67" stroke-width="2.6"/>
     <path d="M141 143q-10 1-14-9-4-12 7-22l-.7-14q0-11 3-16 4-1 8 2 8 5 15 14 11-2 22 1 9-11 17-14 4-1 5 4 2 7-.1 20 10 8 11 18 1 8-5 13-11 11-33 11-22 3-35-8z" fill="url(#carry-magnet-face)"/>
     <path d="M138 108q-2-12 1-19 8 4 15 12zm47-7q7-9 14-11 2 6 0 16z" fill="#e29175" stroke="#b95142" stroke-width=".75"/>
     <path d="M127 125q6-9 16-9 9 0 18 6 12-7 25-3 14-7 22-2 7 6 5 14-3 8-12 12-14 9-32 7-15 2-27-4-14-3-15-15z" fill="#fff2d3"/>
     <path d="M139 116q5-7 11-2m38-.5q6-5 11 2" fill="none" stroke="#51302f" stroke-width="2.05" stroke-linecap="round"/>
     <path d="M165 119q4-3 10 0 2 1 0 3l-5 3-5-3q-2-2 0-3z" fill="#47302f"/>
     <path d="M148 129q10 4 21-1 11 3 23-3-4 12-14 15-16 5-30-11z" fill="#5e3234"/>
     <path d="M152 130q10 1 17-1 8 2 18-1-7 7-16 7-10 0-19-5z" fill="#fff5d9"/>
     <path d="M163 140q8-7 17-3-3 4-10 4z" fill="#e9867a"/>
     <path d="M136 121q4-1 7 1m54-.5q3-1 6 1" fill="none" stroke="#e89d79" stroke-linecap="round" stroke-width="2.25"/>
    </g>
    <g data-contact="pinched-magnet">
     <path data-contact-finger d="M244 197q-14 5-25-4-12-6-22-16l-12-11q-8-3-13-8-8-6-7-13 1-6 6-7 5-1 9 4l11 7 13 1q15-1 22 10 8 8 13 20l10 12z" ${hand}/>
     <path d="M171 141q6-1 10 5l6 4m7 6q6 2 13 4m5 3q9 6 14 13" ${light}/>
     <path d="M188 156q6 2 11 7m-8-3 9 6m14 4q7 5 9 10" ${fold}/>
    </g>
   </g>
  </g>
  ${[false,true].map(pair=>`
  <g class="exp-carry-pose" data-pose="${pair?'pair-bookmark':'bookmark'}" stroke-linejoin="round">
   <path d="M332 250H171q20-14 37-35l22-38 33 10 31 31z" ${cloth}/>
   <path d="M213 210q11-19 17-33l33 10-12 24q-18-10-38-1z" ${cuff}/>
   <g transform="rotate(-9 176 135)">
    <path data-back-grip d="M244 194q-17 5-31-3-18-8-31-21l-16-7q-11-4-13-10-3-7 3-10 6-3 13 2l16 6 10-15q5-7 11-6 5 2 7 9l5 18q11 5 17 17l10 16z" ${hand}/>
    <g data-prop-art="${pair?'pair-bookmark':'bookmark'}">
     ${pair?`<path d="M148 58 174 62 162 156l-25-3z" fill="#946d9c" stroke="#4b3152" stroke-width="1.6"/><path d="m151 67 18 3-8 67-17-3z" fill="#674876"/><path d="m149 91 13 2m-14 5 13 2m-14 5 11 2" fill="none" stroke="#dec6b0" stroke-width="1.6"/>`:''}
     <path d="M166 53l32 4-9 102-16-9-15 6z" fill="${pair?'#39405d':'#28483b'}" stroke="${pair?'#30364c':'#28483b'}" stroke-width="1.5"/>
     <path data-contact-surface d="M164 51l32 4-9 102-16-9-15 6z" fill="${pair?'#6580b0':'#517c62'}" stroke="${pair?'#39405d':'#28483b'}" stroke-width="1.25"/>
     <path d="M168 57l24 3-8 89-13-7-11 4z" fill="none" stroke="#ebcb93" stroke-width="1"/>
     <circle cx="181" cy="62" r="2.3" fill="${pair?'#39405d':'#28483b'}" stroke="#ebcb93" stroke-width="1"/><path d="M181 62q-6-8-11-12l-4-5m15 17q-1-10 3-16l1-3" fill="none" stroke="#d7a55e" stroke-linecap="round" stroke-width="1.7"/>
     ${pair?'<path d="M165 119q7-9 10-16 3-9 10-21m-17 38q8-8 13-16l6-16" fill="none" stroke="#ffe0ab" stroke-dasharray="2 2" stroke-width="1"/><path d="m176 95 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffedc1"/>':'<circle cx="176" cy="101" r="8" fill="none" stroke="#fee496" stroke-width=".9"/><path d="m177 94 3 7-7 7 1-8z" fill="#f4c684"/><path d="M176 90v4m0 14v4m-11-11h4m14 0h4" fill="none" stroke="#fee496" stroke-width=".75"/>'}
     <path d="m166 132 14 1m-11 2 9 1" fill="none" stroke="#ecd4a0" stroke-linecap="round" stroke-width="1"/>
    </g>
    <path d="M187 133q1 4-.65 10-5 1-10-2-1-3 0-6 4-2 11-2z" fill="#4b3627" opacity=".35"/>
    <path data-contact-finger d="M241 192q-15 3-28-4-12-7-20-17l-10-11q-7-6-8-13-2-6 2-9 5-2 10 3l10 8q9 4 15 3 14 1 22 14l10 25z" ${hand}/>
    <path d="M178 141q3-1 7 3l7 6m15 9q6 3 13 8" ${light}/>
    <path d="M191 161q8 4 13 10m5-8q7 5 11 11" ${fold}/>
   </g>
  </g>`).join('')}
  <g class="exp-carry-pose" data-pose="notebook" stroke-linejoin="round">
   <path d="M334 252H172q17-16 37-39l16-25 13-13 35 18 30 20z" ${cloth}/>
   <path d="M188 242q32-28 48-50m-8 37 23-21m16-3 26 22" ${seam}/>
   <path d="m219 209 15-34 36 15-13 23q-21-9-38-4z" ${cuff}/>
   <path d="M227 186q-10 10-23 8-11-1-18-9l-18-7-18-10q-8-5-6-12 1-5 6-6l18 7 21-2 21-14 17 5 12 15 7 17z" ${hand}/>
   <g transform="rotate(-13 175 150)">
    <g data-prop-art="notebook">
     <rect x="123" y="81" width="99" height="103" rx="8" fill="#23483c" stroke="#19382f" stroke-width="1.55"/>
     <path d="M131 165h83q5 0 7-4v13q0 5-7 6h-84q-7 0-7-5v-7z" fill="#f0e5bc" stroke="#647762" stroke-width="1.25"/>
     <path d="M130 170h84m-84 4h84" fill="none" stroke="#b6a880" stroke-width=".9"/>
     <path d="M196 173h5v15l-2.5-2-2.5 2z" fill="#c97964"/>
     <rect data-contact-surface x="121" y="77" width="98" height="91" rx="8" fill="url(#carry-book-green)" stroke="#264633" stroke-width="1.65"/>
     <path d="M136 81v83m3-82v80m6-82h63q7 0 7 7v74" fill="none" stroke="#a8c79f" stroke-width="1" opacity=".41"/>
     <rect x="150" y="90" width="50" height="63" rx="4" fill="none" stroke="#c9ab70" stroke-width="1"/>
     <rect x="153" y="93" width="44" height="57" rx="3" fill="none" stroke="#c9ab70" stroke-width=".58"/>
     <circle cx="175" cy="117" r="16" fill="#2f5d4b"/>
     <path d="M159 118l8-8 7 5 8-10 9 10v13h-32z" fill="#bccd95"/>
     <path d="m160 124 10-5 6 2 6-5 8 8v5h-30z" fill="#83ad93"/>
     <path d="M164 129q7-5 14-5 7-1 10-5" fill="none" stroke="#f2d89e" stroke-width=".9" stroke-dasharray="1.5 1.2"/>
     <circle cx="186" cy="111" r="1.8" fill="#f7ddaa"/>
     <path d="M164 141h22m-17 3h12" stroke="#e7c793" stroke-width="1" stroke-linecap="round"/>
     <path d="M130 92c-16-5-16 6 0 3m0 11c-16-5-16 6 0 3m0 11c-16-5-16 6 0 3m0 11c-16-5-16 6 0 3m0 11c-16-5-16 6 0 3" fill="none" stroke="#b69c73" stroke-width="2.2" stroke-linecap="round"/>
    </g>
    <g data-contact="notebook-braced">
     <path d="M132 149q-9-2-10 4-1 6 8 7l11-.5q5-1 4-5-1-4-7-4zm1 13q-8-1-10 3-1 5 7 6 7 1 12-1 4-2 1-5-2-3-10-3z" ${hand}/>
     <path d="M236 193q-13 4-24-.7-13-5-22-13-7-4-10-12l-13-12q-5-5-4-9 2-5 7-4 5 2 10 7l15 9 11-2q-1-8 3-11 4-3 9 1l11 12q13 3 19 14l7 14z" ${hand} data-contact-finger/>
     <path d="M171 146q4 1 9 6l8 6m22-10q4-1 9 4m4 11q12 4 16 12" ${light}/>
     <path d="M192 167q5 2 10 8m-5-13 12 9m15 6q7 5 10 9" ${fold}/>
    </g>
   </g>
  </g>
 `;
 // /explore has a different base href. Resolve paint servers against this document, never against the alias.
 const page=location.href.split('#')[0];
 for(const element of svg.querySelectorAll('[fill^="url("],[clip-path^="url("]')){
  for(const attr of ['fill','clip-path']){
   const ref=element.getAttribute(attr)?.match(/^url\(#([\w-]+)\)$/);
   if(ref)element.setAttribute(attr,'url("'+page+'#'+ref[1]+'")');
  }
 }
 view.append(svg);
 // Work grip c10e0da2: four fixed, offscreen GLB portraits, not articulated hands.
 // Keep the session-bound SVG active until the requested portrait actually decodes.
 const cache=new Map(),motion=gripMotion(svg);
 let ticket=0,current,disposed=false;
 const active=id=>!disposed&&current===id&&svg.isConnected&&document.fullscreenElement?.contains(svg);
 async function preview(id){
  const T=await import('./vendor/three.module.min.js');
  const {GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js');
  if(!active(id))throw Error('grip cancelled');
  const {scene}=await new GLTFLoader().loadAsync(new URL('./assets/grip/'+id+'.glb?v=south1',import.meta.url).href);
  const frame=gripFrame(id);
  const camera=new T.OrthographicCamera(-.165-frame.left/1000,.165,.125,-.125,.01,2);
  camera.position.set(.015,.212,.49);camera.lookAt(.015,.012,0);
  const sun=new T.DirectionalLight(0xffefd8,2.25);sun.position.set(-.18,.30,.18);
  // Let the geometry of the fingers, rim and tab cast contact shadows.
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-.19,right:.19,top:.18,bottom:-.18,near:.06,far:.74});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.00055;
  sun.shadow.intensity=.82;
  sun.shadow.radius=1.75;
  sun.shadow.bias=-.00022;
  scene.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
  const rim=new T.DirectionalLight(0xc6eaff,1.4);rim.position.set(2,3,-3);
  scene.add(sun,rim,new T.HemisphereLight(0xfffaff,0xffddcd,1.42));
  let r;
  try{
   if(!active(id))throw Error('grip cancelled');
   r=new T.WebGLRenderer({alpha:true,antialias:true});
   let badShader=false;
   r.debug.onShaderError=()=>{badShader=true};
   r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
   r.setSize(frame.pixels,600);r.render(scene,camera);
   if(badShader||r.getContext().isContextLost())throw Error('grip render failed');
   const url=r.domElement.toDataURL();
   if(!url.startsWith('data:image/png'))throw Error('grip capture failed');
   return url;
  }finally{
   const used=new Set();
   scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();used.add(o.material)}});
   for(const mat of used){
    mat.map?.image?.close?.();
    mat.map?.dispose();
    mat.dispose();
   }
   sun.shadow.dispose();r?.dispose();r?.forceContextLoss();
  }
 }
 function grip(id){
  if(id&&active(id)&&svg.querySelector('image[data-grip]')?.dataset.grip===id)return;
  const supported=['tea','soda','noodles','unsweetened-oolong'].includes(id);
  if(current!==id)motion.select(id,supported);
  current=id;
  const serial=++ticket;
  svg.querySelector('image[data-grip]')?.remove();
  svg.querySelectorAll('.exp-carry-pose').forEach(o=>o.style.removeProperty('display'));
  if(!supported)return;
  // Reattach a decoded portrait synchronously on a repeat draw. The SVG
  // still covers the first load and any failed GLB or shader.
  const hideFallback=()=>svg.querySelectorAll('.exp-carry-pose').forEach(o=>o.style.display='none');
  const cached=cache.get(id);
  if(cached?.localName==='image'){
   svg.append(cached);hideFallback();return;
  }
  if(!cache.has(id))cache.set(id,preview(id));
  const pending=cache.get(id);
  const failed=()=>{if(cache.get(id)===pending)cache.delete(id)};
  pending.then(url=>{
   if(serial!==ticket||!active(id))return;
   const img=document.createElementNS(svg.namespaceURI,'image');
   const frame=gripFrame(id);
   img.setAttribute('x',-frame.left);img.setAttribute('width',frame.width);img.setAttribute('height','250');
   img.onload=()=>{
    if(serial!==ticket||!active(id))return;
    hideFallback();
    img.onload=img.onerror=null;
    cache.set(id,img);
    img.dataset.grip=id;
   };
   img.onerror=()=>{img.remove();failed()};
   img.dataset.grip='loading';img.setAttribute('href',url);svg.append(img);
  }).catch(failed);
 }
 function show(id){
  if(disposed)return false;
  grip(id);
  const pose=Object.prototype.hasOwnProperty.call(poses,id)?poses[id]:'';
  if(pose)svg.dataset.pose=pose;else delete svg.dataset.pose;
  svg.toggleAttribute('hidden',!pose);return !!pose;
 }
 function dispose(){
  disposed=true;ticket++;current=null;
  motion.dispose();
  for(const image of svg.querySelectorAll('image[data-grip]')){
   image.onload=image.onerror=null;image.remove()
  }
  cache.clear();
 }
 return {show,svg,dispose};
}

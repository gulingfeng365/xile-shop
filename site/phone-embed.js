(() => {
 if(window.parent===window||new URLSearchParams(location.search).get('embed')!=='explore')return;
 document.body.classList.add('phone-embedded-explore');
})();

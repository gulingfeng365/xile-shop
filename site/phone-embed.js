(() => {
 const mode=new URLSearchParams(location.search).get('embed');
 if(window.parent!==window&&['explore','city2d'].includes(mode))document.body.classList.add('phone-embedded-explore');
})();

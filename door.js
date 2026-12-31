// Runs first. The page needs https, and email links from محاضراتي still arrive at this address.
if (location.protocol === 'http:' && location.hostname.endsWith('moath.space')) location.protocol = 'https:';
else if (/[#&](access_token|error_description)=/.test(location.hash) || /[?&](code|error_description)=/.test(location.search)) {
  location.replace(`./mohadarati/${location.search}${location.hash}`);
}

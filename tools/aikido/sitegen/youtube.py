"""For the helper scripts that read YouTube pages (channels.py, seminars.py): the request headers, and the test for
a challenge page. On a challenge, stop; never try to get past one. Not used by the build."""
import re

UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36'
HEADERS = {'User-Agent': UA, 'Accept-Language': 'en', 'Cookie': 'CONSENT=YES+1; SOCS=CAI'}
CHALLENGE = re.compile(r'(?i)unusual traffic|recaptcha')

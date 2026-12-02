import re
from urllib.parse import urlencode

from .bank import bank_info


def qr_url(order):
    bank = bank_info()
    if not bank.ready:
        return ''
    if not re.fullmatch(r'\d{6}', bank.bin) or not re.fullmatch(r'\d{6,19}', bank.account):
        return ''
    params = urlencode({'amount': order.total, 'addInfo': order.order_code, 'accountName': bank.owner})
    return f'https://img.vietqr.io/image/{bank.bin}-{bank.account}-compact2.png?{params}'

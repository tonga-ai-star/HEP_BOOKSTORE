"""Bank account used for transfer QR codes: the owner's setting in the back office, else .env."""
from dataclasses import dataclass

from django.conf import settings

# NAPAS BIN codes used by VietQR.
BANKS = [
    ('970422', 'MB Bank'), ('970436', 'Vietcombank'), ('970415', 'VietinBank'), ('970418', 'BIDV'),
    ('970405', 'Agribank'), ('970407', 'Techcombank'), ('970416', 'ACB'), ('970432', 'VPBank'),
    ('970423', 'TPBank'), ('970403', 'Sacombank'), ('970441', 'VIB'), ('970426', 'MSB'),
    ('970437', 'HDBank'), ('970443', 'SHB'), ('970448', 'OCB'),
]


@dataclass(frozen=True)
class BankInfo:
    bin: str
    account: str
    owner: str

    @property
    def ready(self):
        return bool(self.bin and self.account and self.owner)

    @property
    def bank_name(self):
        return dict(BANKS).get(self.bin, self.bin)


def bank_info():
    from .models import ShopSetting
    row = ShopSetting.objects.first()
    if row and row.bank_bin and row.bank_account and row.bank_owner:
        return BankInfo(row.bank_bin, row.bank_account, row.bank_owner)
    return BankInfo(settings.BANK_BIN, settings.BANK_ACCOUNT, settings.BANK_OWNER)

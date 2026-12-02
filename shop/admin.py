from django.contrib import admin
from .models import Book,Category,Supplier,Customer,Order,OrderItem,StockMovement,PurchaseOrder,PurchaseItem,ContactMessage
@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    list_display=['title_vi','isbn','price','stock','min_stock','active']
    search_fields=['title_vi','title_ja','isbn']
    list_filter=['category','active','featured']
    prepopulated_fields={'slug':('title_vi',)}
    readonly_fields=['stock','created_at']
@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display=['name_vi','name_ja'];prepopulated_fields={'slug':('name_vi',)}
@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):list_display=['name','phone','email','active']
@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):list_display=['full_name','phone','email']
class OrderItemInline(admin.TabularInline):
    model=OrderItem;extra=0;readonly_fields=['book','title_snapshot','sku_snapshot','quantity','unit_price','line_total'];can_delete=False
    def has_add_permission(self,request,obj=None):return False
    def has_change_permission(self,request,obj=None):return False
    def has_delete_permission(self,request,obj=None):return False
@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display=['order_code','source','status','payment_status','total','created_at']
    list_filter=['source','status','payment_status'];search_fields=['order_code','full_name','phone'];inlines=[OrderItemInline]
    readonly_fields=['order_code','customer','source','status','payment_method','payment_status','full_name','phone','email','address','note','subtotal','shipping_fee','total','created_by','payment_confirmed_by','paid_at','created_at','updated_at']
    def has_add_permission(self,request):return False
    def has_delete_permission(self,request,obj=None):return False
@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    list_display=['book','delta','reason','reference','created_at'];readonly_fields=['book','delta','reason','reference','actor','created_at']
    def has_add_permission(self,request):return False
    def has_change_permission(self,request,obj=None):return False
    def has_delete_permission(self,request,obj=None):return False
class PurchaseItemInline(admin.TabularInline):
    model=PurchaseItem;extra=0;readonly_fields=['purchase','book','quantity','unit_cost'];can_delete=False
    def has_add_permission(self,request,obj=None):return False
    def has_change_permission(self,request,obj=None):return False
    def has_delete_permission(self,request,obj=None):return False
@admin.register(PurchaseOrder)
class PurchaseOrderAdmin(admin.ModelAdmin):
    list_display=['id','supplier','status','created_at','received_at']
    readonly_fields=['supplier','status','note','created_by','created_at','received_at']
    inlines=[PurchaseItemInline]
    def has_add_permission(self,request):return False
    def has_change_permission(self,request,obj=None):return False
    def has_delete_permission(self,request,obj=None):return False
@admin.register(ContactMessage)
class ContactAdmin(admin.ModelAdmin):list_display=['full_name','email','subject','created_at'];readonly_fields=['full_name','email','subject','message','created_at']


from .models import PaymentTransaction, StaffProfile  # noqa: E402


@admin.register(PaymentTransaction)
class PaymentTransactionAdmin(admin.ModelAdmin):
    list_display = ('received_at', 'gateway', 'amount', 'status', 'order', 'provider_txn_id')
    list_filter = ('status', 'gateway')
    search_fields = ('content', 'provider_txn_id', 'reference_code', 'order__order_code')
    readonly_fields = [f.name for f in PaymentTransaction._meta.fields]


@admin.register(StaffProfile)
class StaffProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'role', 'phone')
    list_filter = ('role',)


# Accounts added in Django admin must show up in the back office: give them a role here, and having a role
# turns on "staff status" so they can log in to the admin site (quantri).
from django.contrib.auth import get_user_model  # noqa: E402
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin  # noqa: E402


class StaffProfileInline(admin.StackedInline):
    model = StaffProfile
    can_delete = False
    extra = 1
    max_num = 1
    fields = ('role', 'phone')
    verbose_name = 'Vai trò trong khu quản trị'
    verbose_name_plural = 'Vai trò trong khu quản trị (chọn để nhân viên vào được trang quản trị)'


User = get_user_model()
if admin.site.is_registered(User):
    admin.site.unregister(User)


@admin.register(User)
class HepUserAdmin(BaseUserAdmin):
    inlines = [StaffProfileInline]
    list_display = ('username', 'first_name', 'is_staff', 'is_active', 'is_superuser')

    def get_inline_instances(self, request, obj=None):
        # The "add user" page only takes username + password; the role is chosen on the next page.
        return super().get_inline_instances(request, obj) if obj else []

    def save_related(self, request, form, formsets, change):
        super().save_related(request, form, formsets, change)
        user = form.instance
        if StaffProfile.objects.filter(user=user).exists() and not user.is_staff:
            user.is_staff = True
            user.save(update_fields=['is_staff'])

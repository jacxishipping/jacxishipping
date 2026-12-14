using JacxiShipping.WindowsApp.Services;
using JacxiShipping.WindowsApp.ViewModels;
using Xunit;

namespace JacxiShipping.WindowsApp.Tests;

public class InlineValidationTests
{
    private static AdminStoreService CreateIsolatedStore()
    {
        var tempFile = Path.Combine(Path.GetTempPath(), $"jacxi-validation-{Guid.NewGuid():N}.json");
        return new AdminStoreService(tempFile);
    }

    [Fact]
    public void ShipmentsViewModel_SubmitNewShipment_RejectsInvalidFields()
    {
        var shipmentService = new ShipmentService();
        var vm = new ShipmentsViewModel(shipmentService, new DocumentService());
        var before = shipmentService.GetAllShipments().Count;

        vm.NewVin = "TOO-SHORT";
        vm.NewCustomerName = "";
        vm.NewFreightPrice = "not-a-price";
        vm.SubmitNewShipmentCommand.Execute(null);

        Assert.False(string.IsNullOrWhiteSpace(vm.VinError));
        Assert.False(string.IsNullOrWhiteSpace(vm.CustomerNameError));
        Assert.False(string.IsNullOrWhiteSpace(vm.FreightPriceError));
        Assert.Equal(before, shipmentService.GetAllShipments().Count);
    }

    [Fact]
    public void ShipmentsViewModel_SubmitNewShipment_ClearsErrorsAndAddsValidShipment()
    {
        var shipmentService = new ShipmentService();
        var vm = new ShipmentsViewModel(shipmentService, new DocumentService());
        var before = shipmentService.GetAllShipments().Count;

        vm.NewVin = "1HGCR2F83FL999002";
        vm.NewCustomerName = "Validation Test Customer";
        vm.NewFreightPrice = "2500";
        vm.SubmitNewShipmentCommand.Execute(null);

        Assert.Empty(vm.VinError);
        Assert.Empty(vm.CustomerNameError);
        Assert.Empty(vm.FreightPriceError);
        Assert.Equal(before + 1, shipmentService.GetAllShipments().Count);
    }

    [Fact]
    public void CustomersViewModel_CreateUser_RejectsInvalidEmail()
    {
        var store = CreateIsolatedStore();
        var vm = new CustomersViewModel(store);
        var before = store.GetUsers().Count;

        vm.NewName = "Invalid Email Co";
        vm.NewEmail = "not-an-email";
        vm.CreateUserCommand.Execute(null);

        Assert.False(string.IsNullOrWhiteSpace(vm.EmailError));
        Assert.Equal(before, store.GetUsers().Count);
    }

    [Fact]
    public void CustomersViewModel_EditAfterValidation_ClearsError()
    {
        var store = CreateIsolatedStore();
        var vm = new CustomersViewModel(store);

        vm.NewName = "";
        vm.NewEmail = "also-invalid";
        vm.CreateUserCommand.Execute(null);
        Assert.False(string.IsNullOrWhiteSpace(vm.NameError));

        vm.NewName = "Bosphorus Validation";
        vm.NewEmail = "validation@bosphorus.tr";

        Assert.Empty(vm.NameError);
        Assert.Empty(vm.EmailError);
    }

    [Fact]
    public void InvoicesViewModel_RecordPayment_RejectsOverpayment()
    {
        var store = CreateIsolatedStore();
        var vm = new InvoicesViewModel(store);
        var invoice = vm.Invoices.First(i => i.AmountRemaining > 0);
        vm.SelectedInvoice = invoice;
        var paidBefore = invoice.AmountPaid;
        var ledgerBefore = store.GetLedgerEntries().Count;

        vm.PaymentAmount = (invoice.AmountRemaining + 1).ToString("0.00");
        vm.RecordPaymentCommand.Execute(null);

        Assert.False(string.IsNullOrWhiteSpace(vm.PaymentError));
        Assert.Equal(paidBefore, vm.SelectedInvoice!.AmountPaid);
        Assert.Equal(ledgerBefore, store.GetLedgerEntries().Count);
    }
}
using JacxiShipping.WindowsApp.Models;
using JacxiShipping.WindowsApp.Services;
using JacxiShipping.WindowsApp.ViewModels;
using Xunit;

namespace JacxiShipping.WindowsApp.Tests;

public class SearchAndFilterTests
{
    private sealed class FakeSavedFilterStore : ISavedFilterStore
    {
        public List<SavedFilter> Items { get; private set; } = new();
        public IReadOnlyList<SavedFilter> Load() => Items;
        public void Save(IEnumerable<SavedFilter> filters) => Items = filters.ToList();
    }

    [Fact]
    public void ShipmentsViewModel_SavedFilters_ApplyPersistAndDelete()
    {
        var store = new FakeSavedFilterStore();
        var vm = new ShipmentsViewModel(null, new ShipmentService(), new DocumentService(), null, null, store);
        vm.SearchQuery = "RAV4";
        vm.SelectedFilter = "InTransit";
        vm.NewSavedFilterName = "SUVs in transit";

        vm.SaveFilterCommand.Execute(null);

        var saved = Assert.Single(vm.SavedFilters);
        Assert.Equal("SUVs in transit", saved.Name);
        Assert.Single(store.Items);

        vm.SearchQuery = string.Empty;
        vm.SelectedFilter = "All";
        vm.SelectedSavedFilter = saved;

        Assert.Equal("RAV4", vm.SearchQuery);
        Assert.Equal("InTransit", vm.SelectedFilter);

        vm.DeleteFilterCommand.Execute(null);

        Assert.Empty(vm.SavedFilters);
        Assert.Empty(store.Items);
    }

    [Fact]
    public void ShipmentsViewModel_SortOption_OrdersByTotalDescending()
    {
        var vm = new ShipmentsViewModel(new ShipmentService(), new DocumentService());

        vm.SortOption = "Total high–low";

        var totals = vm.FilteredShipments.Select(s => s.TotalCost).ToList();
        Assert.Equal(totals.OrderByDescending(t => t), totals);
    }

    [Fact]
    public void InvoicesViewModel_SearchQuery_FiltersByInvoiceOrCustomer()
    {
        var tempFile = Path.Combine(Path.GetTempPath(), $"jacxi-invoice-search-{Guid.NewGuid():N}.json");
        var vm = new InvoicesViewModel(new AdminStoreService(tempFile));
        var first = vm.Invoices.First();

        vm.SearchQuery = first.InvoiceNumber;

        Assert.NotEmpty(vm.Invoices);
        Assert.All(vm.Invoices, invoice =>
            Assert.True(
                invoice.InvoiceNumber.Contains(first.InvoiceNumber, StringComparison.OrdinalIgnoreCase) ||
                invoice.CustomerName.Contains(first.InvoiceNumber, StringComparison.OrdinalIgnoreCase)));

        vm.SearchQuery = "no-such-invoice-xyz";
        Assert.Empty(vm.Invoices);
    }

    [Fact]
    public void JsonSavedFilterStore_RoundTrips()
    {
        var path = Path.Combine(Path.GetTempPath(), $"jacxi-filters-{Guid.NewGuid():N}.json");
        try
        {
            var store = new JsonSavedFilterStore(path);
            store.Save(new[]
            {
                new SavedFilter { Name = "Transit", SearchQuery = "MSC", StatusFilter = "InTransit" }
            });

            var loaded = store.Load();

            var filter = Assert.Single(loaded);
            Assert.Equal("Transit", filter.Name);
            Assert.Equal("MSC", filter.SearchQuery);
            Assert.Equal("InTransit", filter.StatusFilter);
        }
        finally
        {
            if (File.Exists(path)) File.Delete(path);
        }
    }
}
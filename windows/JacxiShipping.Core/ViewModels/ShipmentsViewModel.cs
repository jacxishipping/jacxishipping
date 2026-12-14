using System.Collections.ObjectModel;
using System.Text;
using JacxiShipping.WindowsApp.Models;
using JacxiShipping.WindowsApp.Services;

namespace JacxiShipping.WindowsApp.ViewModels;

public class ShipmentsViewModel : ViewModelBase
{
    private readonly IAdminStoreService? _store;
    private readonly ISavedFilterStore? _savedFilterStore;
    private readonly IShipmentService _shipmentService;
    private readonly IDocumentService _documentService;
    private string _searchQuery = string.Empty;
    private string _selectedFilter = "All";
    private Shipment? _selectedShipment;
    private string _statusMessage = string.Empty;
    private bool _isCreatePanelOpen;

    // Create Shipment Form Fields
    private string _newVin = string.Empty;
    private string _newYear = "2024";
    private string _newMake = "Toyota";
    private string _newModel = "Camry SE";
    private string _newLotNumber = string.Empty;
    private string _newAuctionYard = "Copart Dallas, TX";
    private string _newCustomerName = "Tariq Logistics Ltd";
    private string _newDestinationPort = "Port of Mersin, Turkey";
    private string _newFreightPrice = "1950";
    private bool _newIsPurchaseAndShipping;
    private string _newPurchasePrice = "0";
    private string _sortOption = "Newest booking";
    private SavedFilter? _selectedSavedFilter;
    private string _newSavedFilterName = string.Empty;
    private string _vinError = string.Empty;
    private string _customerNameError = string.Empty;
    private string _freightPriceError = string.Empty;

    public ObservableCollection<Shipment> FilteredShipments { get; } = new();
    public ObservableCollection<ContainerRecord> AvailableContainers { get; } = new();
    public ObservableCollection<AdminUser> Customers { get; } = new();
    public ObservableCollection<SavedFilter> SavedFilters { get; } = new();
    public ObservableCollection<string> SortOptions { get; } = new()
    {
        "Newest booking", "Tracking A–Z", "Customer A–Z", "Total high–low"
    };

    public string SearchQuery
    {
        get => _searchQuery;
        set { if (SetProperty(ref _searchQuery, value)) ApplyFilter(); }
    }

    public string SelectedFilter
    {
        get => _selectedFilter;
        set { if (SetProperty(ref _selectedFilter, value)) ApplyFilter(); }
    }

    public Shipment? SelectedShipment
    {
        get => _selectedShipment;
        set => SetProperty(ref _selectedShipment, value);
    }

    public string StatusMessage
    {
        get => _statusMessage;
        set => SetProperty(ref _statusMessage, value);
    }

    public bool IsCreatePanelOpen
    {
        get => _isCreatePanelOpen;
        set => SetProperty(ref _isCreatePanelOpen, value);
    }

    public string SortOption
    {
        get => _sortOption;
        set { if (SetProperty(ref _sortOption, value)) ApplyFilter(); }
    }

    public SavedFilter? SelectedSavedFilter
    {
        get => _selectedSavedFilter;
        set
        {
            if (!SetProperty(ref _selectedSavedFilter, value) || value is null) return;
            _searchQuery = value.SearchQuery;
            OnPropertyChanged(nameof(SearchQuery));
            _selectedFilter = value.StatusFilter;
            OnPropertyChanged(nameof(SelectedFilter));
            ApplyFilter();
        }
    }

    public string NewSavedFilterName
    {
        get => _newSavedFilterName;
        set => SetProperty(ref _newSavedFilterName, value);
    }

    public string NewVin { get => _newVin; set { if (SetProperty(ref _newVin, value)) VinError = string.Empty; } }
    public string VinError { get => _vinError; private set => SetProperty(ref _vinError, value); }
    public string NewYear { get => _newYear; set => SetProperty(ref _newYear, value); }
    public string NewMake { get => _newMake; set => SetProperty(ref _newMake, value); }
    public string NewModel { get => _newModel; set => SetProperty(ref _newModel, value); }
    public string NewLotNumber { get => _newLotNumber; set => SetProperty(ref _newLotNumber, value); }
    public string NewAuctionYard { get => _newAuctionYard; set => SetProperty(ref _newAuctionYard, value); }
    public string NewCustomerName { get => _newCustomerName; set { if (SetProperty(ref _newCustomerName, value)) CustomerNameError = string.Empty; } }
    public string CustomerNameError { get => _customerNameError; private set => SetProperty(ref _customerNameError, value); }
    public string NewDestinationPort { get => _newDestinationPort; set => SetProperty(ref _newDestinationPort, value); }
    public string NewFreightPrice { get => _newFreightPrice; set { if (SetProperty(ref _newFreightPrice, value)) FreightPriceError = string.Empty; } }
    public string FreightPriceError { get => _freightPriceError; private set => SetProperty(ref _freightPriceError, value); }
    public bool NewIsPurchaseAndShipping { get => _newIsPurchaseAndShipping; set => SetProperty(ref _newIsPurchaseAndShipping, value); }
    public string NewPurchasePrice { get => _newPurchasePrice; set => SetProperty(ref _newPurchasePrice, value); }

    public RelayCommand FilterAllCommand { get; }
    public RelayCommand FilterInTransitCommand { get; }
    public RelayCommand FilterCustomsCommand { get; }
    public RelayCommand FilterDeliveredCommand { get; }
    public RelayCommand FilterBookedCommand { get; }

    public RelayCommand SelectShipmentCommand { get; }
    public RelayCommand GenerateBOLCommand { get; }
    public RelayCommand GenerateInvoiceCommand { get; }
    public RelayCommand IssueReleaseTokenCommand { get; }
    public RelayCommand RequestGatePassCommand { get; }
    public RelayCommand MarkDeliveredCommand { get; }
    public RelayCommand AdvanceMilestoneCommand { get; }
    public RelayCommand ExportManifestCommand { get; }
    public RelayCommand ExportExcelCommand { get; }
    public RelayCommand ToggleCreatePanelCommand { get; }
    public RelayCommand SubmitNewShipmentCommand { get; }
    public RelayCommand RefreshCommand { get; }
    public RelayCommand SaveFilterCommand { get; }
    public RelayCommand DeleteFilterCommand { get; }

    private readonly IPlatformInteractionService _platform;
    private readonly IJacxiCloudClient? _cloud;

    public ShipmentsViewModel(IShipmentService shipmentService, IDocumentService documentService)
        : this(null, shipmentService, documentService, null, null, null)
    {
    }

    public ShipmentsViewModel(IAdminStoreService? store, IShipmentService shipmentService, IDocumentService documentService, IPlatformInteractionService? platform = null, IJacxiCloudClient? cloud = null, ISavedFilterStore? savedFilterStore = null)
    {
        _store = store;
        _savedFilterStore = savedFilterStore;
        _shipmentService = shipmentService;
        _documentService = documentService;
        _platform = platform ?? new HeadlessPlatformInteractionService();
        _cloud = cloud;

        FilterAllCommand = new RelayCommand(() => SelectedFilter = "All");
        FilterInTransitCommand = new RelayCommand(() => SelectedFilter = "InTransit");
        FilterCustomsCommand = new RelayCommand(() => SelectedFilter = "CustomsHold");
        FilterDeliveredCommand = new RelayCommand(() => SelectedFilter = "Delivered");
        FilterBookedCommand = new RelayCommand(() => SelectedFilter = "Booked");

        SaveFilterCommand = new RelayCommand(() =>
        {
            var name = NewSavedFilterName.Trim();
            if (string.IsNullOrWhiteSpace(name))
            {
                StatusMessage = "Enter a name for the saved filter first.";
                return;
            }

            var existing = SavedFilters.FirstOrDefault(f => f.Name.Equals(name, StringComparison.OrdinalIgnoreCase));
            if (existing is null)
            {
                existing = new SavedFilter { Name = name };
                SavedFilters.Add(existing);
            }

            existing.SearchQuery = SearchQuery;
            existing.StatusFilter = SelectedFilter;
            PersistSavedFilters();
            NewSavedFilterName = string.Empty;
            StatusMessage = $"Saved filter '{name}'.";
        });

        DeleteFilterCommand = new RelayCommand(() =>
        {
            if (SelectedSavedFilter is null) return;
            if (!_platform.ConfirmAction("Delete Saved Filter", $"Delete the saved filter '{SelectedSavedFilter.Name}'?", "Delete", isDestructive: true))
                return;
            var name = SelectedSavedFilter.Name;
            SavedFilters.Remove(SelectedSavedFilter);
            SelectedSavedFilter = null;
            PersistSavedFilters();
            StatusMessage = $"Deleted saved filter '{name}'.";
        });

        SelectShipmentCommand = new RelayCommand(param =>
        {
            if (param is Shipment s) SelectedShipment = s;
        });

        GenerateBOLCommand = new RelayCommand(() =>
        {
            if (SelectedShipment == null) return;
            var doc = _documentService.GenerateBillOfLading(SelectedShipment);
            StatusMessage = $"Generated Bill of Lading #{doc.DocumentId} successfully!";
        }, () => SelectedShipment != null);

        GenerateInvoiceCommand = new RelayCommand(() =>
        {
            if (SelectedShipment == null || _store == null) return;
            var inv = _store.GenerateInvoiceForShipment(SelectedShipment.Id);
            StatusMessage = $"Invoice {inv.InvoiceNumber} ({inv.TotalFormatted}) ready in Invoices.";
        }, () => SelectedShipment != null);

        IssueReleaseTokenCommand = new RelayCommand(() =>
        {
            if (SelectedShipment == null || _store == null) return;
            _store.IssueReleaseToken(SelectedShipment.Id);
            ApplyFilter();
            SelectedShipment = _shipmentService.GetByTrackingNumber(SelectedShipment.TrackingNumber);
            StatusMessage = $"Issued Release Token: {SelectedShipment?.ReleaseToken}";
        }, () => SelectedShipment != null);

        RequestGatePassCommand = new RelayCommand(() =>
        {
            if (SelectedShipment == null || _store == null) return;
            _store.RequestGatePass(SelectedShipment.Id);
            ApplyFilter();
            SelectedShipment = _shipmentService.GetByTrackingNumber(SelectedShipment.TrackingNumber);
            StatusMessage = $"Gate pass requested for {SelectedShipment?.TrackingNumber}.";
        }, () => SelectedShipment != null);

        MarkDeliveredCommand = new RelayCommand(() =>
        {
            if (SelectedShipment == null) return;
            if (!_platform.ConfirmAction("Mark Shipment Delivered", $"Mark {SelectedShipment.TrackingNumber} ({SelectedShipment.Vehicle.FullDescription}) as Delivered?", "Mark Delivered"))
                return;

            var targetId = SelectedShipment.Id;
            _shipmentService.UpdateStatus(SelectedShipment.TrackingNumber, ShipmentStatus.Delivered);
            if (_store?.Session.IsCloudConnected == true && !string.IsNullOrWhiteSpace(_store.Session.BearerToken) && _cloud != null)
            {
                _ = _cloud.PushShipmentStatusAsync(_store.Session.ServerUrl, _store.Session.BearerToken, targetId, ShipmentSimpleStatus.DELIVERED);
            }
            ApplyFilter();
            SelectedShipment = _shipmentService.GetByTrackingNumber(SelectedShipment.TrackingNumber);
            StatusMessage = $"Shipment #{SelectedShipment?.TrackingNumber} marked as Delivered!";
        }, () => SelectedShipment != null && SelectedShipment.Status != ShipmentStatus.Delivered);

        AdvanceMilestoneCommand = new RelayCommand(() =>
        {
            if (SelectedShipment == null) return;
            var next = SelectedShipment.Status switch
            {
                ShipmentStatus.Booked => ShipmentStatus.VehicleReceived,
                ShipmentStatus.VehicleReceived => ShipmentStatus.ContainerLoaded,
                ShipmentStatus.ContainerLoaded => ShipmentStatus.InTransit,
                ShipmentStatus.InTransit => ShipmentStatus.CustomsHold,
                ShipmentStatus.CustomsHold => ShipmentStatus.CustomsCleared,
                ShipmentStatus.CustomsCleared => ShipmentStatus.Delivered,
                _ => ShipmentStatus.Delivered
            };
            var nextSimple = next switch
            {
                ShipmentStatus.Booked => ShipmentSimpleStatus.DISPATCHING,
                ShipmentStatus.VehicleReceived => ShipmentSimpleStatus.ON_HAND,
                ShipmentStatus.ContainerLoaded => ShipmentSimpleStatus.IN_TRANSIT,
                ShipmentStatus.InTransit => ShipmentSimpleStatus.IN_TRANSIT,
                ShipmentStatus.CustomsHold => ShipmentSimpleStatus.IN_TRANSIT,
                ShipmentStatus.CustomsCleared => ShipmentSimpleStatus.RELEASED,
                ShipmentStatus.Delivered => ShipmentSimpleStatus.DELIVERED,
                _ => ShipmentSimpleStatus.ON_HAND
            };
            var targetId = SelectedShipment.Id;
            _shipmentService.UpdateStatus(SelectedShipment.TrackingNumber, next);
            if (_store?.Session.IsCloudConnected == true && !string.IsNullOrWhiteSpace(_store.Session.BearerToken) && _cloud != null)
            {
                _ = _cloud.PushShipmentStatusAsync(_store.Session.ServerUrl, _store.Session.BearerToken, targetId, nextSimple);
            }
            ApplyFilter();
            SelectedShipment = _shipmentService.GetByTrackingNumber(SelectedShipment.TrackingNumber);
            StatusMessage = $"Advanced status to {SelectedShipment?.StatusDisplayText}.";
        }, () => SelectedShipment != null && SelectedShipment.Status != ShipmentStatus.Delivered);

        ExportManifestCommand = new RelayCommand(() =>
        {
            var sb = new StringBuilder();
            sb.AppendLine("TrackingNumber,ContainerNumber,Customer,VIN,Vehicle,Origin,Destination,Status,TotalCost");
            foreach (var s in FilteredShipments)
            {
                sb.AppendLine($"{s.TrackingNumber},{s.ContainerNumber},\"{s.CustomerName}\",{s.Vehicle.Vin},\"{s.Vehicle.FullDescription}\",\"{s.OriginPort}\",\"{s.DestinationPort}\",{s.StatusDisplayText},{s.TotalCost}");
            }
            StatusMessage = $"Manifest exported {FilteredShipments.Count} shipments to CSV buffer.";
        });

        ExportExcelCommand = new RelayCommand(() =>
        {
            var docs = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
            if (string.IsNullOrWhiteSpace(docs)) docs = Path.GetTempPath();
            var path = Path.Combine(docs, "JacxiShipping", "Exports", $"Shipments_{DateTime.Now:yyyyMMdd_HHmm}.xlsx");
            new ExcelExportService().ExportShipmentsWorkbook(FilteredShipments, path);
            _platform.OpenPathWithShell(path);
            StatusMessage = $"✓ Exported Excel workbook ({FilteredShipments.Count} rows) → {Path.GetFileName(path)}";
        });

        ToggleCreatePanelCommand = new RelayCommand(() => IsCreatePanelOpen = !IsCreatePanelOpen);
        RefreshCommand = new RelayCommand(ApplyFilter);

        SubmitNewShipmentCommand = new RelayCommand(() =>
        {
            if (!ValidateNewShipment())
            {
                StatusMessage = "Fix the highlighted shipment fields.";
                return;
            }

            int.TryParse(NewYear, out var yr);
            if (yr < 1950) yr = 2024;
            decimal.TryParse(NewFreightPrice, out var freight);
            decimal.TryParse(NewPurchasePrice, out var purch);

            var customer = _store?.GetUsers().FirstOrDefault(u => u.Name.Equals(NewCustomerName, StringComparison.OrdinalIgnoreCase));

            var shp = new Shipment
            {
                UserId = customer?.Id ?? "usr-001",
                CustomerName = string.IsNullOrWhiteSpace(NewCustomerName) ? "Walk-in Client" : NewCustomerName.Trim(),
                CustomerEmail = customer?.Email ?? "client@jacxishipping.com",
                CustomerPhone = customer?.Phone ?? "+1 (201) 555-0199",
                ServiceType = NewIsPurchaseAndShipping ? ServiceType.PURCHASE_AND_SHIPPING : ServiceType.SHIPPING_ONLY,
                PurchasePrice = NewIsPurchaseAndShipping && purch > 0 ? purch : null,
                SimpleStatus = ShipmentSimpleStatus.ON_HAND,
                Status = ShipmentStatus.VehicleReceived,
                OriginPort = "Port of Newark, NJ",
                DestinationPort = NewDestinationPort,
                OceanFreightCost = freight - 500m > 0 ? freight - 500m : freight,
                InlandTowingCost = 350m,
                DocumentationFee = 150m,
                CompanyShippingFare = (freight - 500m > 0 ? freight - 500m : freight) * 0.85m,
                Vehicle = new VehicleInspection
                {
                    Vin = string.IsNullOrWhiteSpace(NewVin) ? $"1HGCM82633A{Random.Shared.Next(100000, 999999)}" : NewVin.Trim().ToUpperInvariant(),
                    Year = yr,
                    Make = string.IsNullOrWhiteSpace(NewMake) ? "Toyota" : NewMake.Trim(),
                    Model = string.IsNullOrWhiteSpace(NewModel) ? "Camry" : NewModel.Trim(),
                    LotNumber = string.IsNullOrWhiteSpace(NewLotNumber) ? Random.Shared.Next(40000000, 89999999).ToString() : NewLotNumber.Trim(),
                    AuctionYard = NewAuctionYard,
                    RunsAndDrives = true,
                    HasKeys = true,
                    TitleStatus = "Clean Export Title"
                }
            };

            _shipmentService.AddShipment(shp);
            IsCreatePanelOpen = false;
            ApplyFilter();
            SelectedShipment = shp;
            StatusMessage = $"Created shipment {shp.TrackingNumber} ({shp.Vehicle.FullDescription}).";
        });

        if (_savedFilterStore is not null)
        {
            foreach (var filter in _savedFilterStore.Load()) SavedFilters.Add(filter);
        }

        ApplyFilter();
        SelectedShipment = FilteredShipments.FirstOrDefault();
    }

    public void ApplyFilter()
    {
        RunGuarded(() =>
        {
            ShipmentStatus? status = _selectedFilter switch
            {
                "InTransit" => ShipmentStatus.InTransit,
                "CustomsHold" => ShipmentStatus.CustomsHold,
                "Delivered" => ShipmentStatus.Delivered,
                "Booked" => ShipmentStatus.Booked,
                _ => null
            };

            IEnumerable<Shipment> items = _shipmentService.SearchShipments(SearchQuery, status);
            items = _sortOption switch
            {
                "Tracking A–Z" => items.OrderBy(s => s.TrackingNumber, StringComparer.OrdinalIgnoreCase),
                "Customer A–Z" => items.OrderBy(s => s.CustomerName, StringComparer.OrdinalIgnoreCase),
                "Total high–low" => items.OrderByDescending(s => s.TotalCost),
                _ => items.OrderByDescending(s => s.BookingDate, StringComparer.OrdinalIgnoreCase)
            };

            FilteredShipments.Clear();
            foreach (var item in items) FilteredShipments.Add(item);

            if (_store != null)
            {
                AvailableContainers.Clear();
                foreach (var c in _store.GetContainers()) AvailableContainers.Add(c);
                Customers.Clear();
                foreach (var u in _store.GetUsers().Where(x => x.Role == "user")) Customers.Add(u);
            }
        }, "Could not load shipments");
    }

    private bool ValidateNewShipment()
    {
        var vin = (NewVin ?? string.Empty).Trim();
        VinError = vin.Length == 0
            ? string.Empty
            : vin.Length != 17
                ? "VIN must be exactly 17 characters, or leave it blank to auto-generate."
                : vin.ToUpperInvariant().IndexOfAny(new[] { 'I', 'O', 'Q' }) >= 0
                    ? "VIN cannot contain the letters I, O or Q."
                    : string.Empty;

        CustomerNameError = string.IsNullOrWhiteSpace(NewCustomerName)
            ? "Customer name is required."
            : string.Empty;

        FreightPriceError = !decimal.TryParse(NewFreightPrice, out var freight) || freight <= 0
            ? "Enter a shipping price greater than zero."
            : string.Empty;

        return string.IsNullOrEmpty(VinError)
            && string.IsNullOrEmpty(CustomerNameError)
            && string.IsNullOrEmpty(FreightPriceError);
    }

    private void PersistSavedFilters()
    {
        try
        {
            _savedFilterStore?.Save(SavedFilters);
        }
        catch (Exception ex)
        {
            StatusMessage = $"Could not save filters: {ex.Message}";
        }
    }
}

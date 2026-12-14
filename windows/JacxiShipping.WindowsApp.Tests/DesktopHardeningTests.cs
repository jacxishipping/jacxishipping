using JacxiShipping.WindowsApp.Models;
using JacxiShipping.WindowsApp.Services;
using JacxiShipping.WindowsApp.ViewModels;
using Xunit;

namespace JacxiShipping.WindowsApp.Tests;

public class DesktopHardeningTests
{
    private static AdminStoreService CreateIsolatedStore()
    {
        var tempFile = Path.Combine(Path.GetTempPath(), $"jacxi-hardening-{Guid.NewGuid():N}.json");
        return new AdminStoreService(tempFile);
    }

    [Fact]
    public void SignIn_WithEmptyCode_StaysLockedWithoutNetwork()
    {
        var store = CreateIsolatedStore();
        var main = new MainViewModel(store);

        main.LoginCodeInput = string.Empty;
        main.SignInLocalCommand.Execute(null);

        Assert.False(main.IsAdminAuthenticated);
        Assert.Contains("login code", main.LoginStatus, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void SignIn_WithLocalAdminCode_Unlocks()
    {
        var store = CreateIsolatedStore();
        var main = new MainViewModel(store);
        var admin = store.GetUsers().First(u => u.Role == "admin");

        main.LoginEmail = admin.Email;
        main.LoginCodeInput = admin.LoginCode;
        main.SignInLocalCommand.Execute(null);

        Assert.True(main.IsAdminAuthenticated);
        Assert.Equal(admin.Id, store.Session.CurrentAdmin.Id);
    }

    [Fact]
    public void Navigate_ToForbiddenTab_ShowsAccessNoticeAndKeepsCurrentTab()
    {
        var store = CreateIsolatedStore();
        store.Session.CurrentAdmin = store.GetUsers().First(u => u.Role == "operations");
        var main = new MainViewModel(store);

        main.Navigate("Settings"); // operations role lacks users:manage

        Assert.Equal("Dashboard", main.CurrentTab);
        Assert.True(main.HasAccessNotice);
        Assert.Contains("Access denied", main.AccessNotice, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void RbacService_CanAccessTab_FailsClosedForUnknownTabs()
    {
        Assert.True(RbacService.CanAccessTab("admin", "Settings"));
        Assert.False(RbacService.CanAccessTab("operations", "Settings"));
        Assert.False(RbacService.CanAccessTab("admin", "NotARealTab"));
        Assert.False(RbacService.CanAccessTab("admin", string.Empty));
    }

    [Fact]
    public void RecordInvoicePayment_OverpaymentIsCappedAtRemainingBalance()
    {
        var store = CreateIsolatedStore();
        var invoice = store.GetInvoices().First(i => i.AmountRemaining > 0);
        var remaining = invoice.AmountRemaining;

        store.RecordInvoicePayment(invoice.Id, remaining + 5000m, "BANK");

        var updated = store.GetInvoices().First(i => i.Id == invoice.Id);
        Assert.Equal(invoice.Total, updated.AmountPaid);
        Assert.Equal(0m, updated.AmountRemaining);
        Assert.Equal(UserInvoiceStatus.PAID, updated.Status);
    }

    [Fact]
    public void RunDueRecurringExpenses_IsIdempotentForTheSameDay()
    {
        var store = CreateIsolatedStore();
        store.AddRecurringExpense(new RecurringExpenseRecord
        {
            Id = "rec-hardening",
            Title = "Hardening Lease",
            Category = OfficeExpenseCategory.RENT,
            Amount = 10m,
            Frequency = "MONTHLY",
            Vendor = "Test Vendor",
            NextDueDate = DateTime.Today.ToString("yyyy-MM-dd")
        });

        var firstRun = store.RunDueRecurringExpenses();
        var expenseCountAfterFirst = store.GetOfficeExpenses().Count;
        var secondRun = store.RunDueRecurringExpenses();

        Assert.True(firstRun >= 1);
        Assert.Equal(0, secondRun);
        Assert.Equal(expenseCountAfterFirst, store.GetOfficeExpenses().Count);
    }

    [Fact]
    public void AssignShipmentToContainer_RespectsCapacity()
    {
        var store = CreateIsolatedStore();
        var container = new ContainerRecord
        {
            Id = "cnt-cap-1",
            ContainerNumber = "MSCU0000001",
            MaxCapacity = 1,
            CurrentCount = 0
        };
        store.AddContainer(container);

        var shipments = store.GetShipments().Take(2).ToList();
        Assert.Equal(2, shipments.Count);

        store.AssignShipmentToContainer(shipments[0].Id, container.Id);
        store.AssignShipmentToContainer(shipments[1].Id, container.Id);

        var updated = store.GetContainers().First(c => c.Id == container.Id);
        Assert.Equal(1, updated.CurrentCount);
        Assert.Equal(container.Id, store.GetShipments().First(s => s.Id == shipments[0].Id).ContainerId);
        Assert.NotEqual(container.Id, store.GetShipments().First(s => s.Id == shipments[1].Id).ContainerId);
    }

    [Fact]
    public void MergeCloudPayload_PreservesLocalMilestonesFinanceAndTracking()
    {
        var store = CreateIsolatedStore();
        var local = store.GetShipments().First();
        local.TrackingNumber = "JCX-LOCAL-1";
        local.OceanFreightCost = 1999m;
        local.Milestones.Add(new ShipmentMilestone("Loaded", "Newark", "2026-12-01", true, true, "Loaded at terminal"));
        var milestoneCount = local.Milestones.Count;
        store.SaveState();

        var payload = new CloudSyncPayload
        {
            Success = false,
            FailedRequests = 1,
            Shipments = new List<Shipment>
            {
                new()
                {
                    Id = local.Id,
                    TrackingNumber = "JX-CLOUD12",
                    Vehicle = new VehicleInspection { Vin = local.Vehicle.Vin },
                    OceanFreightCost = 0m,
                    Milestones = new List<ShipmentMilestone>()
                }
            }
        };

        var merged = store.MergeCloudPayload(payload);
        var updated = store.GetShipments().First(s => s.Id == local.Id);

        Assert.Equal(1, merged);
        Assert.Equal("JCX-LOCAL-1", updated.TrackingNumber);
        Assert.Equal(1999m, updated.OceanFreightCost);
        Assert.Equal(milestoneCount, updated.Milestones.Count);
    }

    [Fact]
    public void AdminStore_PersistsEncryptedPayload()
    {
        if (!OperatingSystem.IsWindows()) return;

        var path = Path.Combine(Path.GetTempPath(), $"jacxi-secure-{Guid.NewGuid():N}.json");
        var store = new AdminStoreService(path);
        var admin = store.GetUsers().First(u => u.Role == "admin");
        store.Session.CurrentAdmin = admin;
        store.Session.BearerToken = "secret-bearer-token-123";
        store.SaveState();

        var raw = File.ReadAllText(path);
        Assert.StartsWith("JX1:", raw);
        Assert.DoesNotContain(admin.LoginCode, raw);
        Assert.DoesNotContain("secret-bearer-token-123", raw);

        // Release the exclusive state lease before reopening the same file.
        store.Dispose();
        using var reloaded = new AdminStoreService(path);
        Assert.Equal("secret-bearer-token-123", reloaded.Session.BearerToken);
        Assert.Contains(reloaded.GetUsers(), u => u.LoginCode == admin.LoginCode);
    }

    [Fact]
    public void CrashLogger_WritesExceptionDetailsWithoutThrowing()
    {
        var directory = Path.Combine(Path.GetTempPath(), $"jacxi-logs-{Guid.NewGuid():N}");
        try
        {
            var logger = new CrashLogger(directory);
            var path = logger.TryLog("unit-test", new InvalidOperationException("boom"));

            Assert.NotNull(path);
            var text = File.ReadAllText(path!);
            Assert.Contains("unit-test", text);
            Assert.Contains("InvalidOperationException", text);
            Assert.Contains("boom", text);
        }
        finally
        {
            try
            {
                if (Directory.Exists(directory)) Directory.Delete(directory, recursive: true);
            }
            catch
            {
                // Best-effort temp cleanup.
            }
        }
    }
    [Fact]
    public void AdminStore_RejectsSecondOwnerOfSameStateFile()
    {
        var path = Path.Combine(Path.GetTempPath(), $"jacxi-lock-{Guid.NewGuid():N}.json");

        using (var first = new AdminStoreService(path))
        {
            var ex = Assert.Throws<StateFileLockedException>(() => new AdminStoreService(path));
            Assert.Equal(path, ex.StatePath);
            Assert.Contains("already", ex.Message, StringComparison.OrdinalIgnoreCase);
        }

        using var reopened = new AdminStoreService(path);
        Assert.NotEmpty(reopened.GetShipments());
    }

    [Fact]
    public void SessionLockService_LocksAfterIdleTimeoutAndResetsOnActivity()
    {
        var now = new DateTimeOffset(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);
        var service = new SessionLockService(TimeSpan.FromMinutes(15), () => now);
        var lockRequests = 0;
        service.LockRequested += () => lockRequests++;

        now += TimeSpan.FromMinutes(14);
        Assert.False(service.CheckIdle());

        service.RecordActivity();
        now += TimeSpan.FromMinutes(14);
        Assert.False(service.CheckIdle());

        now += TimeSpan.FromMinutes(1);
        Assert.True(service.CheckIdle());
        Assert.True(service.IsLocked);
        Assert.Equal(1, lockRequests);

        // A locked session never re-raises until it is unlocked.
        now += TimeSpan.FromHours(1);
        Assert.False(service.CheckIdle());
        Assert.Equal(1, lockRequests);

        service.Unlock();
        now += TimeSpan.FromMinutes(16);
        Assert.True(service.CheckIdle());
        Assert.Equal(2, lockRequests);
    }

    [Fact]
    public void LockSession_ShowsLockScreenAndClearsEnteredCode()
    {
        var store = CreateIsolatedStore();
        var main = new MainViewModel(store);
        var admin = store.GetUsers().First(u => u.Role == "admin");

        main.LoginEmail = admin.Email;
        main.LoginCodeInput = admin.LoginCode;
        main.SignInLocalCommand.Execute(null);
        Assert.True(main.IsAdminAuthenticated);

        main.LoginCodeInput = "ABC12345";
        main.LockSession("Session expired. Sign in again.");

        Assert.False(main.IsAdminAuthenticated);
        Assert.Equal(string.Empty, main.LoginCodeInput);
        Assert.Contains("expired", main.LoginStatus, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void RememberSession_DefaultsOffAndPersistsChoiceInSessionState()
    {
        var store = CreateIsolatedStore();
        var main = new MainViewModel(store);
        Assert.False(main.RememberSession);

        var admin = store.GetUsers().First(u => u.Role == "admin");
        main.RememberSession = true;
        main.LoginEmail = admin.Email;
        main.LoginCodeInput = admin.LoginCode;
        main.SignInLocalCommand.Execute(null);

        Assert.True(main.IsAdminAuthenticated);
        Assert.True(store.Session.RememberMe);
        Assert.Equal(admin.Email, store.Session.SavedLoginEmail);
    }

    [Theory]
    [InlineData("v3.10.0", "3.9.0", true)]
    [InlineData("v3.1.0", "3.1.0", false)]
    [InlineData("v3.1.0", "3.0.9", true)]
    [InlineData("v2.9.9", "3.0.0", false)]
    [InlineData("v3.0.9", "3.0.10", false)]
    [InlineData("v3.2", "3.2.0", false)]
    public void AutoUpdateService_ComparesVersionsNumerically(string candidate, string current, bool expected)
    {
        Assert.Equal(expected, AutoUpdateService.IsNewerVersion(candidate, current));
    }
}

using JacxiShipping.WindowsApp.Models;
using JacxiShipping.WindowsApp.Services;
using JacxiShipping.WindowsApp.ViewModels;
using Xunit;

namespace JacxiShipping.WindowsApp.Tests;

public class ConnectivityTests
{
    private static AdminStoreService CreateIsolatedStore(out string path)
    {
        path = Path.Combine(Path.GetTempPath(), $"jacxi-connectivity-{Guid.NewGuid():N}.json");
        return new AdminStoreService(path);
    }

    private static void Cleanup(string path)
    {
        try
        {
            if (File.Exists(path)) File.Delete(path);
        }
        catch (IOException)
        {
            // Best-effort temp cleanup only.
        }
    }

    [Fact]
    public async Task OfflineState_SurfacesQueuedChangesAndSavedLocallyMessage()
    {
        var store = CreateIsolatedStore(out var path);
        try
        {
            store.Session.BearerToken = "test-token";
            store.Session.IsCloudConnected = true;
            store.SaveState();

            var network = new FixedNetworkStatusService();
            using var coordinator = new CloudSyncCoordinator(store, new JacxiCloudClient());
            var main = new MainViewModel(store, syncCoordinator: coordinator, networkStatusService: network);

            network.SetOnline(false);
            store.UpdateShipmentSimpleStatus(store.GetShipments().First().Id, ShipmentSimpleStatus.ON_HAND);
            await WaitUntilAsync(() => main.IsOffline && main.PendingCloudChanges == 1);

            Assert.True(main.IsOffline);
            Assert.Equal(1, main.PendingCloudChanges);
            Assert.Contains("saved on this device", main.ConnectivityBannerText, StringComparison.OrdinalIgnoreCase);
            Assert.Contains("1 change", main.ConnectivityBannerText, StringComparison.OrdinalIgnoreCase);
            Assert.StartsWith("Offline", main.SyncBadgeText, StringComparison.Ordinal);
            Assert.True(main.HasSyncWarning);
        }
        finally
        {
            store.Dispose();
            Cleanup(path);
        }
    }

    private static async Task WaitUntilAsync(Func<bool> condition)
    {
        for (var attempt = 0; attempt < 100 && !condition(); attempt++)
            await Task.Delay(10);
        Assert.True(condition(), "Timed out waiting for the view model to apply a background update.");
    }

    [Fact]
    public void Reconnect_ClearsOfflineBannerAndRestoresOnlineBadgeState()
    {
        var store = CreateIsolatedStore(out var path);
        try
        {
            var network = new FixedNetworkStatusService(isOnline: false);
            var main = new MainViewModel(store, networkStatusService: network);

            Assert.True(main.IsOffline);

            network.SetOnline(true);

            Assert.True(main.IsOnline);
            Assert.False(main.IsOffline);
            Assert.DoesNotContain("offline", main.SyncBadgeText, StringComparison.OrdinalIgnoreCase);
            Assert.False(main.HasSyncWarning);
        }
        finally
        {
            store.Dispose();
            Cleanup(path);
        }
    }
}
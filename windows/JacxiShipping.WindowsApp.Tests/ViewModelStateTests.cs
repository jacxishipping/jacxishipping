using JacxiShipping.WindowsApp.ViewModels;
using Xunit;

namespace JacxiShipping.WindowsApp.Tests;

public class ViewModelStateTests
{
    private sealed class TestViewModel : ViewModelBase
    {
        public bool Run(Action operation, string? context = null) => RunGuarded(operation, context);
    }

    [Fact]
    public void RunGuarded_Success_TracksLoadingAndLeavesNoError()
    {
        var vm = new TestViewModel();
        var loadingDuringOperation = false;

        var result = vm.Run(() => loadingDuringOperation = vm.IsLoading);

        Assert.True(result);
        Assert.True(loadingDuringOperation);
        Assert.False(vm.IsLoading);
        Assert.False(vm.HasError);
        Assert.Equal(string.Empty, vm.ErrorMessage);
    }

    [Fact]
    public void RunGuarded_Exception_CapturesContextAndClearsLoading()
    {
        var vm = new TestViewModel();

        var result = vm.Run(() => throw new InvalidOperationException("disk offline"), "Could not load shipments");

        Assert.False(result);
        Assert.False(vm.IsLoading);
        Assert.True(vm.HasError);
        Assert.Contains("Could not load shipments", vm.ErrorMessage);
        Assert.Contains("disk offline", vm.ErrorMessage);
    }

    [Fact]
    public void RunGuarded_NextSuccess_ClearsPreviousError()
    {
        var vm = new TestViewModel();
        vm.Run(() => throw new InvalidOperationException("boom"), "Could not load");

        var result = vm.Run(() => { });

        Assert.True(result);
        Assert.False(vm.HasError);
        Assert.Equal(string.Empty, vm.ErrorMessage);
    }
}
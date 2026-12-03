import { render, screen } from '@testing-library/react-native';
import { Text, View } from 'react-native';

describe('test tooling', () => {
  it('renders a native component and queries it', async () => {
    await render(
      <View>
        <Text>jacxi</Text>
      </View>
    );

    expect(screen.getByText('jacxi')).toBeOnTheScreen();
  });
});

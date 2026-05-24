import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/app.dart';

void main() {
  testWidgets('shows onboarding then login screen', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(const ProviderScope(child: RealHrApp()));

    await tester.pump(const Duration(milliseconds: 1800));
    expect(find.text('Welcome'), findsOneWidget);

    await tester.tap(find.text('Skip'));
    await tester.pumpAndSettle();

    expect(find.text('RealHR'), findsWidgets);
    expect(find.text('Sign In'), findsOneWidget);
  });
}

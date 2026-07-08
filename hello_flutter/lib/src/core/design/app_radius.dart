import 'package:flutter/material.dart';

class AppRadius {
  AppRadius._();

  static const double xs = 4.0;
  static const double sm = 8.0;
  static const double md = 12.0;
  static const double lg = 16.0;
  static const double xl = 24.0;
  static const double full = 999.0;

  // BorderRadius helpers
  static BorderRadius get borderXS => BorderRadius.circular(xs);
  static BorderRadius get borderSM => BorderRadius.circular(sm);
  static BorderRadius get borderMD => BorderRadius.circular(md);
  static BorderRadius get borderLG => BorderRadius.circular(lg);
  static BorderRadius get borderXL => BorderRadius.circular(xl);
  static BorderRadius get borderFull => BorderRadius.circular(full);

  // RoundedRectangleBorder helpers for Cards / Buttons
  static RoundedRectangleBorder get shapeXS => RoundedRectangleBorder(borderRadius: borderXS);
  static RoundedRectangleBorder get shapeSM => RoundedRectangleBorder(borderRadius: borderSM);
  static RoundedRectangleBorder get shapeMD => RoundedRectangleBorder(borderRadius: borderMD);
  static RoundedRectangleBorder get shapeLG => RoundedRectangleBorder(borderRadius: borderLG);
  static RoundedRectangleBorder get shapeXL => RoundedRectangleBorder(borderRadius: borderXL);
  static RoundedRectangleBorder get shapeFull => RoundedRectangleBorder(borderRadius: borderFull);
}

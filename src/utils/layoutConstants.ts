import { ElementLayout, CertificateLayoutConfig } from '../types';

export interface FontOption {
  label: string;
  value: string;
  cssStack: string;
  category: 'formal' | 'telugu' | 'indic' | 'serif' | 'sans';
}

export const CURATED_FONTS: FontOption[] = [
  {
    label: '1. Noto Sans Telugu',
    value: 'Noto Sans Telugu',
    cssStack: "'Noto Sans Telugu', 'Segoe UI', Tahoma, sans-serif",
    category: 'telugu'
  },
  {
    label: '2. Noto Serif Telugu',
    value: 'Noto Serif Telugu',
    cssStack: "'Noto Serif Telugu', 'Times New Roman', Georgia, serif",
    category: 'telugu'
  },
  {
    label: '3. Noto Sans',
    value: 'Noto Sans',
    cssStack: "'Noto Sans', 'Segoe UI', Arial, sans-serif",
    category: 'sans'
  },
  {
    label: '4. Noto Serif',
    value: 'Noto Serif',
    cssStack: "'Noto Serif', Georgia, 'Times New Roman', serif",
    category: 'serif'
  },
  {
    label: '5. Noto Sans Devanagari',
    value: 'Noto Sans Devanagari',
    cssStack: "'Noto Sans Devanagari', 'Segoe UI', sans-serif",
    category: 'indic'
  },
  {
    label: '6. Noto Serif Devanagari',
    value: 'Noto Serif Devanagari',
    cssStack: "'Noto Serif Devanagari', Georgia, serif",
    category: 'indic'
  },
  {
    label: '7. Noto Sans Tamil',
    value: 'Noto Sans Tamil',
    cssStack: "'Noto Sans Tamil', 'Segoe UI', sans-serif",
    category: 'indic'
  },
  {
    label: '8. Noto Serif Tamil',
    value: 'Noto Serif Tamil',
    cssStack: "'Noto Serif Tamil', Georgia, serif",
    category: 'indic'
  },
  {
    label: '9. Times New Roman',
    value: 'Times New Roman',
    cssStack: "'Times New Roman', Times, Georgia, serif",
    category: 'serif'
  },
  {
    label: '10. Georgia',
    value: 'Georgia',
    cssStack: "Georgia, 'Times New Roman', serif",
    category: 'serif'
  },
  {
    label: '11. Cambria',
    value: 'Cambria',
    cssStack: "Cambria, Georgia, 'Times New Roman', serif",
    category: 'serif'
  },
  {
    label: '12. Arial',
    value: 'Arial',
    cssStack: "Arial, Helvetica, sans-serif",
    category: 'sans'
  },
  {
    label: '13. Arial Narrow',
    value: 'Arial Narrow',
    cssStack: "'Arial Narrow', Arial, sans-serif",
    category: 'sans'
  },
  {
    label: '14. Calibri',
    value: 'Calibri',
    cssStack: "Calibri, Candara, 'Segoe UI', Optima, Arial, sans-serif",
    category: 'sans'
  },
  {
    label: '15. Garamond',
    value: 'Garamond',
    cssStack: "Garamond, 'EB Garamond', Baskerville, serif",
    category: 'serif'
  },
  {
    label: '16. Palatino Linotype',
    value: 'Palatino Linotype',
    cssStack: "'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif",
    category: 'serif'
  },
  {
    label: '17. Book Antiqua',
    value: 'Book Antiqua',
    cssStack: "'Book Antiqua', Palatino, 'Palatino Linotype', serif",
    category: 'serif'
  },
  {
    label: '18. Liberation Serif',
    value: 'Liberation Serif',
    cssStack: "'Liberation Serif', 'Times New Roman', Times, serif",
    category: 'serif'
  },
  {
    label: '19. Liberation Sans',
    value: 'Liberation Sans',
    cssStack: "'Liberation Sans', Arial, Helvetica, sans-serif",
    category: 'sans'
  },
  {
    label: '20. Playfair Display',
    value: 'Playfair Display',
    cssStack: "'Playfair Display', Georgia, 'Times New Roman', serif",
    category: 'formal'
  }
];

export interface EditableElementDef {
  id: string;
  name: string;
  category: 'header' | 'details' | 'content' | 'signature' | 'footer' | 'image';
  type: 'text' | 'image' | 'container';
  defaultValues: ElementLayout;
}

export const EDITABLE_ELEMENTS: EditableElementDef[] = [
  // 1. Top Headers
  {
    id: 'teluguHeading1',
    name: 'Telugu Title: Government (ఆంధ్రప్రదేశ్ ప్రభుత్వం)',
    category: 'header',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Noto Sans Telugu',
      fontSize: 24,
      fontWeight: 900,
      fontStyle: 'normal',
      color: '#0d7a36',
      textAlign: 'center',
      scaleX: 1,
      visible: true,
      locked: false
    }
  },
  {
    id: 'teluguHeading2',
    name: 'Telugu Title: Department (గ్రామ, వార్డు సచివాలయ శాఖ)',
    category: 'header',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Noto Sans Telugu',
      fontSize: 28,
      fontWeight: 900,
      fontStyle: 'normal',
      color: '#111827',
      textAlign: 'center',
      scaleX: 1,
      visible: true,
      locked: false
    }
  },
  {
    id: 'govtLogoLeft',
    name: 'AP Emblem Logo (Header Left)',
    category: 'header',
    type: 'image',
    defaultValues: {
      x: 0,
      y: 0,
      width: 125,
      height: 125,
      scale: 1,
      opacity: 1,
      lockAspectRatio: true,
      visible: true,
      locked: false
    }
  },
  {
    id: 'policeLogo',
    name: 'AP Police Emblem Logo (Header Center)',
    category: 'header',
    type: 'image',
    defaultValues: {
      x: 0,
      y: 0,
      width: 145,
      height: 145,
      scale: 1,
      opacity: 1,
      lockAspectRatio: true,
      visible: true,
      locked: false
    }
  },
  {
    id: 'govtLogoRight',
    name: 'AP Emblem Logo (Header Right)',
    category: 'header',
    type: 'image',
    defaultValues: {
      x: 0,
      y: 0,
      width: 125,
      height: 125,
      scale: 1,
      opacity: 1,
      lockAspectRatio: true,
      visible: true,
      locked: false
    }
  },
  {
    id: 'serialNumber',
    name: 'APESD Serial Number',
    category: 'header',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Roboto',
      fontSize: 18,
      fontWeight: 900,
      fontStyle: 'normal',
      color: '#dc2626',
      textAlign: 'right',
      scaleX: 1,
      visible: true,
      locked: false
    }
  },
  {
    id: 'symbolBadge',
    name: 'Top Decorative Badge (Centered)',
    category: 'header',
    type: 'image',
    defaultValues: {
      x: 0,
      y: 0,
      width: 180,
      height: 24,
      scale: 1,
      opacity: 1,
      lockAspectRatio: true,
      visible: true,
      locked: false
    }
  },
  {
    id: 'emblemLogo',
    name: 'Second Decorative Emblem (Centered Axis)',
    category: 'header',
    type: 'image',
    defaultValues: {
      x: 0,
      y: 0,
      width: 70,
      height: 70,
      scale: 1,
      opacity: 0.9,
      lockAspectRatio: true,
      visible: true,
      locked: false
    }
  },
  {
    id: 'watermarkLogo',
    name: 'Central Watermark Emblem',
    category: 'image',
    type: 'image',
    defaultValues: {
      x: 0,
      y: 0,
      width: 320,
      height: 320,
      scale: 1,
      opacity: 0.08,
      lockAspectRatio: true,
      visible: true,
      locked: true
    }
  },

  // 2. Government Main Headings
  {
    id: 'governamentHeading',
    name: 'Government Heading (Government of Andhra Pradesh)',
    category: 'header',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Playfair Display',
      fontSize: 22,
      fontWeight: 900,
      fontStyle: 'normal',
      color: '#1a202c',
      textAlign: 'center',
      scaleX: 1,
      visible: true,
      locked: false
    }
  },
  {
    id: 'governamentDepartment',
    name: 'Government Department (Police Department)',
    category: 'header',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Playfair Display',
      fontSize: 22,
      fontWeight: 900,
      fontStyle: 'normal',
      color: '#1a202c',
      textAlign: 'center',
      scaleX: 1,
      visible: true,
      locked: false
    }
  },
  {
    id: 'policeVereficationheading',
    name: 'Police Verification Heading',
    category: 'header',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Georgia',
      fontSize: 14,
      fontWeight: 900,
      fontStyle: 'normal',
      color: '#1f2937',
      textAlign: 'center',
      scaleX: 1,
      visible: true,
      locked: false
    }
  },
  {
    id: 'certifacteHeading',
    name: 'Certificate Heading (Certificate for Job Verification)',
    category: 'header',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Georgia',
      fontSize: 14,
      fontWeight: 900,
      fontStyle: 'normal',
      color: '#1f2937',
      textAlign: 'center',
      scaleX: 1,
      visible: true,
      locked: false
    }
  },
  {
    id: 'issuedByHeading',
    name: 'Issued By Heading',
    category: 'header',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Georgia',
      fontSize: 14,
      fontWeight: 900,
      fontStyle: 'normal',
      color: '#1f2937',
      textAlign: 'center',
      scaleX: 1,
      visible: true,
      locked: false
    }
  },

  // 3. Application Details & Barcode
  {
    id: 'applicationDetailsLeft',
    name: 'Application No & Date (Left Section)',
    category: 'details',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Roboto',
      fontSize: 14,
      fontWeight: 900,
      color: '#111827',
      textAlign: 'left',
      scaleX: 1,
      visible: true,
      locked: false
    }
  },
  {
    id: 'barcodeContainer',
    name: 'Barcode & Tracking Block (Right Section)',
    category: 'details',
    type: 'container',
    defaultValues: {
      x: 0,
      y: 0,
      scale: 1,
      visible: true,
      locked: false
    }
  },
  {
    id: 'barcodeImage',
    name: 'Scannable Barcode Image',
    category: 'details',
    type: 'image',
    defaultValues: {
      x: 0,
      y: 0,
      width: 180,
      height: 40,
      scale: 1,
      opacity: 1,
      lockAspectRatio: true,
      visible: true,
      locked: false
    }
  },
  {
    id: 'barcodeNumber',
    name: 'Barcode Text Number',
    category: 'details',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Roboto',
      fontSize: 12,
      fontWeight: 900,
      color: '#111827',
      textAlign: 'center',
      letterSpacing: 1,
      scaleX: 1,
      visible: true,
      locked: false
    }
  },

  // 4. Content Bodies
  {
    id: 'certificateDescription',
    name: 'Certificate Subject Description',
    category: 'content',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Georgia',
      fontSize: 14.5,
      fontWeight: 400,
      fontStyle: 'normal',
      lineHeight: 1.6,
      color: '#1f2937',
      textAlign: 'justify',
      scaleX: 1,
      visible: true,
      locked: false
    }
  },
  {
    id: 'approverTextHeading',
    name: 'Approver Comments Heading',
    category: 'content',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Georgia',
      fontSize: 18,
      fontWeight: 900,
      fontStyle: 'normal',
      color: '#111827',
      textAlign: 'center',
      scaleX: 1,
      visible: true,
      locked: false
    }
  },
  {
    id: 'approvalCommnetText',
    name: 'Approval Comment Body Text',
    category: 'content',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Georgia',
      fontSize: 14,
      fontWeight: 400,
      fontStyle: 'normal',
      lineHeight: 1.6,
      color: '#1f2937',
      textAlign: 'justify',
      scaleX: 1,
      visible: true,
      locked: false
    }
  },

  // 5. Signature Section
  {
    id: 'signatureContainer',
    name: 'Signature Box Block',
    category: 'signature',
    type: 'container',
    defaultValues: {
      x: 0,
      y: 0,
      width: 280,
      scale: 1,
      visible: true,
      locked: false
    }
  },
  {
    id: 'certifiedByLabel',
    name: 'Certified By Label',
    category: 'signature',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Georgia',
      fontSize: 13,
      fontWeight: 700,
      fontStyle: 'normal',
      color: '#111827',
      textAlign: 'left',
      scaleX: 1,
      visible: true,
      locked: false
    }
  },
  {
    id: 'signatureImage',
    name: 'Officer Signature Image',
    category: 'signature',
    type: 'image',
    defaultValues: {
      x: 0,
      y: 0,
      width: 100,
      height: 45,
      scale: 1,
      opacity: 1,
      lockAspectRatio: true,
      visible: true,
      locked: false
    }
  },
  {
    id: 'signatureName',
    name: 'Officer Signature Name',
    category: 'signature',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Georgia',
      fontSize: 13,
      fontWeight: 700,
      fontStyle: 'normal',
      color: '#111827',
      textAlign: 'left',
      scaleX: 1,
      visible: true,
      locked: false
    }
  },
  {
    id: 'signatureDesignation',
    name: 'Officer Signature Designation',
    category: 'signature',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Georgia',
      fontSize: 12,
      fontWeight: 400,
      fontStyle: 'normal',
      color: '#374151',
      textAlign: 'left',
      scaleX: 1,
      visible: true,
      locked: false
    }
  },

  // 6. Footer Section & Note
  {
    id: 'esdLogo',
    name: 'ESD Department Logo (Footer Left)',
    category: 'footer',
    type: 'image',
    defaultValues: {
      x: 0,
      y: 0,
      width: 110,
      height: 45,
      scale: 1,
      opacity: 1,
      lockAspectRatio: true,
      visible: true,
      locked: false
    }
  },
  {
    id: 'footerBadge',
    name: 'Footer Security Badge',
    category: 'footer',
    type: 'image',
    defaultValues: {
      x: 0,
      y: 0,
      width: 160,
      height: 24,
      scale: 1,
      opacity: 1,
      lockAspectRatio: true,
      visible: true,
      locked: false
    }
  },
  {
    id: 'bottomNote',
    name: 'Bottom Note Section (Green Background)',
    category: 'footer',
    type: 'text',
    defaultValues: {
      x: 0,
      y: 0,
      fontFamily: 'Georgia',
      fontSize: 11,
      fontWeight: 400,
      fontStyle: 'italic',
      color: '#2b452b',
      textAlign: 'left',
      lineHeight: 1.4,
      scaleX: 1,
      visible: true,
      locked: false
    }
  }
];

export interface CanvasPresetDef {
  id: 'a4-standard' | 'a4-300dpi' | 'fhd' | '4k' | 'custom';
  label: string;
  width: number;
  height: number;
  dpi: number;
  description: string;
}

export const CANVAS_PRESETS: CanvasPresetDef[] = [
  {
    id: 'a4-standard',
    label: 'A4 Standard (860 × 1215 px)',
    width: 860,
    height: 1215,
    dpi: 96,
    description: 'Standard on-screen vector A4 coordinate space'
  },
  {
    id: 'a4-300dpi',
    label: 'A4 Print High-Res (2480 × 3508 px - 300 DPI)',
    width: 2480,
    height: 3508,
    dpi: 300,
    description: 'Industry-standard 300 DPI physical print definition'
  },
  {
    id: 'fhd',
    label: 'Full HD (1920 × 1080 px)',
    width: 1920,
    height: 1080,
    dpi: 96,
    description: '16:9 Landscape display & presentation format'
  },
  {
    id: '4k',
    label: '4K Ultra HD (3840 × 2160 px)',
    width: 3840,
    height: 2160,
    dpi: 150,
    description: 'Ultra high-definition master graphic canvas'
  },
  {
    id: 'custom',
    label: 'Custom Dimensions',
    width: 860,
    height: 1215,
    dpi: 96,
    description: 'User-specified width, height, and DPI resolution'
  }
];

export const getDefaultLayoutConfig = (): CertificateLayoutConfig => {
  const elements: { [key: string]: ElementLayout } = {};
  EDITABLE_ELEMENTS.forEach((el) => {
    elements[el.id] = { ...el.defaultValues };
  });
  return {
    elements,
    canvas: {
      width: 860,
      height: 1215,
      preset: 'a4-standard',
      dpi: 96
    },
    showGrid: false,
    gridSize: 20,
    snapToGrid: false,
    showSafeArea: false,
    showCenterAxis: true
  };
};

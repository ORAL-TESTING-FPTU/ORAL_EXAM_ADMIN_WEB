'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { LuCircleX, LuX } from 'react-icons/lu';
import { Button } from './ui/button';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function formatLimit(value: string, type: string) {
  if (type !== 'date' && type !== 'datetime-local') return value;
  const [date, time] = value.split('T');
  return [date.split('-').reverse().join('/'), time].filter(Boolean).join(' ');
}

function validationMessage(field: Field) {
  const validity = field.validity;
  if (validity.customError) return field.validationMessage;
  if (validity.badInput) return field.type === 'number' ? 'Vui lòng nhập một số hợp lệ.' : 'Vui lòng nhập đầy đủ ngày hoặc giờ hợp lệ.';
  if (validity.valueMissing) return 'Vui lòng điền thông tin bắt buộc.';
  if (validity.typeMismatch && field.type === 'email') return 'Vui lòng nhập địa chỉ email hợp lệ.';
  if (field instanceof HTMLInputElement) {
    if (validity.rangeUnderflow || validity.rangeOverflow) {
      const min = formatLimit(field.min, field.type);
      const max = formatLimit(field.max, field.type);
      if (min && max) return `Vui lòng chọn giá trị từ ${min} đến ${max}.`;
      return min ? `Giá trị tối thiểu là ${min}.` : `Giá trị tối đa là ${max}.`;
    }
    if (validity.stepMismatch && field.type === 'number') {
      return !field.step || field.step === '1' ? 'Vui lòng nhập số nguyên.' : `Vui lòng nhập theo bước ${field.step}.`;
    }
    if (validity.patternMismatch && field.name === 'username') return 'Tài khoản không được chứa khoảng trắng.';
  }
  if (!(field instanceof HTMLSelectElement)) {
    if (validity.tooShort) return `Vui lòng nhập ít nhất ${field.minLength} ký tự.`;
    if (validity.tooLong) return `Vui lòng nhập tối đa ${field.maxLength} ký tự.`;
  }
  return 'Vui lòng kiểm tra lại định dạng của trường này.';
}

export default function FormValidationToast() {
  const [field, setField] = useState<Field | null>(null);

  useEffect(() => {
    let firstInvalid: Field | null = null;
    let timer: number;
    function handleInvalid(event: Event) {
      const target = event.target;
      if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement)) return;
      event.preventDefault();
      // One submit fires an invalid event for every failing field.
      if (firstInvalid) return;
      firstInvalid = target;
      timer = window.setTimeout(() => {
        firstInvalid = null;
        if (!target.isConnected || target.validity.valid) return;
        target.focus();
        setField(target);
      }, 0);
    }
    document.addEventListener('invalid', handleInvalid, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('invalid', handleInvalid, true);
    };
  }, []);

  useEffect(() => {
    if (!field) return;
    const dismiss = () => setField(null);
    const timer = window.setTimeout(dismiss, 6000);
    field.addEventListener('input', dismiss);
    field.form?.addEventListener('reset', dismiss);
    return () => {
      window.clearTimeout(timer);
      field.removeEventListener('input', dismiss);
      field.form?.removeEventListener('reset', dismiss);
    };
  }, [field]);

  if (!field) return null;
  const label = field.getAttribute('aria-label') || field.labels?.[0]?.textContent?.trim();
  const container = field.closest('dialog, [role="dialog"]') ?? document.body;
  return createPortal(
    <div className="toast-stack validation-toast">
      <div className="toast error" role="alert">
        <span className="toast-icon"><LuCircleX aria-hidden="true" /></span>
        <span className="toast-content">
          <strong>{label || 'Thông tin chưa hợp lệ'}</strong>
          <span>{validationMessage(field)}</span>
        </span>
        <Button variant="ghost" size="icon" className="toast-close" type="button" aria-label="Đóng thông báo lỗi" onClick={() => setField(null)}>
          <LuX aria-hidden="true" />
        </Button>
      </div>
    </div>,
    container,
  );
}

package com.tsw.exception;

public class UnsupportedFileTypeException extends ApiException {

    public UnsupportedFileTypeException() {
        super(ApiErrorCode.UNSUPPORTED_FILE_TYPE, "Dozwolone są tylko zdjęcia JPG, PNG, WEBP lub GIF");
    }
}
